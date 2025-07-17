import { motion } from 'framer-motion';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import { CpuChipIcon, FireIcon, BoltIcon } from '@heroicons/react/24/outline';

const mockGPUs = [
  { id: '1', name: 'RTX 4090', temperature: 68, hashrate: '125.4', power: 320, memory: 24, utilization: 98 },
  { id: '2', name: 'RTX 4080', temperature: 65, hashrate: '98.7', power: 280, memory: 16, utilization: 95 },
  { id: '3', name: 'RTX 3090', temperature: 71, hashrate: '85.2', power: 350, memory: 24, utilization: 99 },
  { id: '4', name: 'RTX 3080 Ti', temperature: 69, hashrate: '78.9', power: 300, memory: 12, utilization: 97 },
  { id: '5', name: 'RTX 3080', temperature: 67, hashrate: '75.3', power: 290, memory: 10, utilization: 96 },
  { id: '6', name: 'RTX 3070 Ti', temperature: 64, hashrate: '62.1', power: 250, memory: 8, utilization: 94 },
];

export default function GPUMonitor() {
  const { gpus } = useSelector((state: RootState) => state.mining);
  const displayGPUs = gpus.length > 0 ? gpus : mockGPUs;

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6">
        <h3 className="text-2xl font-orbitron font-bold text-gold-300 mb-6 flex items-center space-x-3">
          <CpuChipIcon className="w-8 h-8" />
          <span>GPU FARM STATUS</span>
        </h3>

        <div className="grid grid-cols-1 gap-4">
          {displayGPUs.map((gpu, index) => (
            <motion.div
              key={gpu.id}
              initial={{ x: -50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: index * 0.1 }}
              className="relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-gold-500/5 to-transparent" />
              
              <div className="relative bg-black-400/50 border border-gold-500/20 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="text-lg font-orbitron font-bold text-gold-300">
                      {gpu.name}
                    </h4>
                    <p className="text-sm text-gold-600 font-mono">GPU {gpu.id}</p>
                  </div>
                  
                  <div className={`
                    px-3 py-1 rounded-full text-xs font-mono
                    ${gpu.utilization > 90 ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}
                  `}>
                    {gpu.utilization}% USAGE
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-4">
                  <div>
                    <div className="flex items-center space-x-2 mb-1">
                      <BoltIcon className="w-4 h-4 text-yellow-400" />
                      <span className="text-xs text-gold-600">Hashrate</span>
                    </div>
                    <p className="text-lg font-orbitron font-bold text-gold-300">
                      {gpu.hashrate} MH/s
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center space-x-2 mb-1">
                      <FireIcon className="w-4 h-4 text-orange-400" />
                      <span className="text-xs text-gold-600">Temperature</span>
                    </div>
                    <p className={`text-lg font-orbitron font-bold ${
                      gpu.temperature > 70 ? 'text-orange-400' : 'text-gold-300'
                    }`}>
                      {gpu.temperature}°C
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center space-x-2 mb-1">
                      <BoltIcon className="w-4 h-4 text-red-400" />
                      <span className="text-xs text-gold-600">Power</span>
                    </div>
                    <p className="text-lg font-orbitron font-bold text-gold-300">
                      {gpu.power}W
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center space-x-2 mb-1">
                      <CpuChipIcon className="w-4 h-4 text-blue-400" />
                      <span className="text-xs text-gold-600">Memory</span>
                    </div>
                    <p className="text-lg font-orbitron font-bold text-gold-300">
                      {gpu.memory}GB
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-gold-600 mb-1">
                    <span>Performance</span>
                    <span>{gpu.utilization}%</span>
                  </div>
                  <div className="w-full bg-black-300 rounded-full h-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${gpu.utilization}%` }}
                      transition={{ duration: 1, delay: index * 0.1 }}
                      className="h-full bg-gradient-to-r from-gold-600 to-gold-400"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="glass-panel p-6">
        <h3 className="text-lg font-orbitron font-bold text-gold-300 mb-4">
          Farm Statistics
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-black-400/50 rounded-lg p-4">
            <p className="text-sm text-gold-600 mb-1">Total Hashrate</p>
            <p className="text-2xl font-orbitron font-bold text-gold-300">
              {displayGPUs.reduce((sum, gpu) => sum + parseFloat(gpu.hashrate as string), 0).toFixed(1)} MH/s
            </p>
          </div>
          <div className="bg-black-400/50 rounded-lg p-4">
            <p className="text-sm text-gold-600 mb-1">Power Consumption</p>
            <p className="text-2xl font-orbitron font-bold text-gold-300">
              {displayGPUs.reduce((sum, gpu) => sum + gpu.power, 0)}W
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}