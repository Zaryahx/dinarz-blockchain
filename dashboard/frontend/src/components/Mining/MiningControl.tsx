import { motion } from 'framer-motion';
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import { setMiningActive, setPool } from '@/store/slices/miningSlice';
import { PlayIcon, PauseIcon, Cog6ToothIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

interface MiningControlProps {
  compact?: boolean;
}

const miningPools = [
  { id: 'remote', name: 'Host Your Own Pool (Share Mining)', url: 'Your computer becomes a mining pool', fee: 1 },
  { id: 'pool1', name: 'Dinarz Official Pool', url: 'pool.dinarz.network:3333', fee: 1 },
  { id: 'pool2', name: 'CryptoMine Pool', url: 'mine.crypto.com:4444', fee: 2 },
  { id: 'pool3', name: 'HashPower Pool', url: 'hash.power.io:5555', fee: 1.5 },
];

export default function MiningControl({ compact = false }: MiningControlProps) {
  const dispatch = useDispatch();
  const { isActive, pool } = useSelector((state: RootState) => state.mining);
  const [selectedPool, setSelectedPool] = useState(pool || miningPools[0].id);
  const [minerAddress, setMinerAddress] = useState('');

  const handleToggleMining = async () => {
    if (!minerAddress && !isActive) {
      toast.error('Please enter your wallet address');
      return;
    }
    
    try {
      // Handle environment variables or use default API URL
      const apiUrl = (import.meta as any).env?.VITE_API_URL || 'http://localhost:8336';
      
      if (!isActive) {
        // Start mining
        const response = await fetch(`${apiUrl}/api/mining/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            minerAddress, 
            poolId: selectedPool,
            threads: 4, // Default threads
            intensity: 20 // Default intensity
          })
        });
        
        if (!response.ok) throw new Error('Failed to start mining');
        
        dispatch(setMiningActive(true));
        dispatch(setPool(selectedPool));
        toast.success('Mining started successfully');
      } else {
        // Stop mining
        const response = await fetch(`${apiUrl}/api/mining/stop`, {
          method: 'POST'
        });
        
        if (!response.ok) throw new Error('Failed to stop mining');
        
        dispatch(setMiningActive(false));
        toast.success('Mining stopped');
      }
    } catch (error) {
      console.error('Mining operation failed:', error);
      toast.error(`Mining operation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  if (compact) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel p-6"
      >
        <h3 className="text-lg font-orbitron font-bold text-gold-300 mb-4">
          Quick Controls
        </h3>
        
        <button
          onClick={handleToggleMining}
          className={`
            w-full py-4 rounded-lg font-orbitron font-bold text-lg
            transition-all duration-300 transform hover:scale-105
            ${isActive
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 shadow-neon-red'
              : 'bg-green-500/20 text-green-400 hover:bg-green-500/30 shadow-neon-green'
            }
          `}
        >
          <div className="flex items-center justify-center space-x-3">
            {isActive ? (
              <>
                <PauseIcon className="w-6 h-6" />
                <span>STOP MINING</span>
              </>
            ) : (
              <>
                <PlayIcon className="w-6 h-6" />
                <span>START MINING</span>
              </>
            )}
          </div>
        </button>

        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between py-2">
            <span className="text-gold-600 text-sm">Status</span>
            <span className={`font-mono text-sm ${isActive ? 'text-green-400' : 'text-red-400'}`}>
              {isActive ? 'MINING' : 'IDLE'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-gold-600 text-sm">Efficiency</span>
            <span className="font-mono text-sm text-gold-400">98.5%</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-gold-600 text-sm">Uptime</span>
            <span className="font-mono text-sm text-gold-400">23:45:12</span>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel p-8"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-orbitron font-bold text-gold-300 flex items-center space-x-3">
          <Cog6ToothIcon className="w-8 h-8" />
          <span>Mining Configuration</span>
        </h3>
      </div>

      <div className="space-y-6">
        <div>
          <label className="block text-gold-400 font-mono text-sm mb-2">
            Wallet Address
          </label>
          <input
            type="text"
            value={minerAddress}
            onChange={(e) => setMinerAddress(e.target.value)}
            placeholder="Enter your DNZ wallet address"
            className="w-full px-4 py-3 bg-black-400/50 border border-gold-500/30 rounded-lg
                     text-gold-300 font-mono placeholder-gold-700 focus:outline-none
                     focus:border-gold-400 focus:shadow-neon-gold transition-all"
          />
        </div>

        <div>
          <label className="block text-gold-400 font-mono text-sm mb-2">
            Mining Pool
          </label>
          <select
            value={selectedPool}
            onChange={(e) => setSelectedPool(e.target.value)}
            className="w-full px-4 py-3 bg-black-400/50 border border-gold-500/30 rounded-lg
                     text-gold-300 font-mono focus:outline-none focus:border-gold-400
                     focus:shadow-neon-gold transition-all"
          >
            {miningPools.map((pool) => (
              <option key={pool.id} value={pool.id}>
                {pool.name} - {pool.url} (Fee: {pool.fee}%)
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-gold-400 font-mono text-sm mb-2">
              Worker Name
            </label>
            <input
              type="text"
              placeholder="rig-001"
              className="w-full px-4 py-3 bg-black-400/50 border border-gold-500/30 rounded-lg
                       text-gold-300 font-mono placeholder-gold-700 focus:outline-none
                       focus:border-gold-400 focus:shadow-neon-gold transition-all"
            />
          </div>
          <div>
            <label className="block text-gold-400 font-mono text-sm mb-2">
              Intensity
            </label>
            <input
              type="number"
              placeholder="20"
              min="1"
              max="30"
              className="w-full px-4 py-3 bg-black-400/50 border border-gold-500/30 rounded-lg
                       text-gold-300 font-mono placeholder-gold-700 focus:outline-none
                       focus:border-gold-400 focus:shadow-neon-gold transition-all"
            />
          </div>
        </div>

        <button
          onClick={handleToggleMining}
          className={`
            w-full py-4 rounded-lg font-orbitron font-bold text-lg
            transition-all duration-300 transform hover:scale-105
            ${isActive
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 shadow-neon-red'
              : 'bg-green-500/20 text-green-400 hover:bg-green-500/30 shadow-neon-green'
            }
          `}
        >
          <div className="flex items-center justify-center space-x-3">
            {isActive ? (
              <>
                <PauseIcon className="w-6 h-6" />
                <span>STOP MINING</span>
              </>
            ) : (
              <>
                <PlayIcon className="w-6 h-6" />
                <span>START MINING</span>
              </>
            )}
          </div>
        </button>
      </div>
    </motion.div>
  );
}