import { motion } from 'framer-motion';
import { useState } from 'react';
import { ShieldCheckIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

export default function ValidatorRegistration() {
  const [stakeAmount, setStakeAmount] = useState('');
  const [commission, setCommission] = useState('5');

  const handleRegister = () => {
    if (parseFloat(stakeAmount) < 100000) {
      toast.error('Minimum stake is 100,000 DNZ');
      return;
    }
    toast.success('Validator registration submitted');
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-panel p-6"
    >
      <div className="flex items-center space-x-3 mb-6">
        <ShieldCheckIcon className="w-8 h-8 text-gold-400" />
        <h3 className="text-xl font-orbitron font-bold text-gold-300">
          Become a Validator
        </h3>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-gold-400 font-mono text-sm mb-2">
            Stake Amount (DNZ)
          </label>
          <input
            type="number"
            value={stakeAmount}
            onChange={(e) => setStakeAmount(e.target.value)}
            placeholder="100000"
            className="w-full px-4 py-3 bg-black-400/50 border border-gold-500/30 rounded-lg
                     text-gold-300 font-mono placeholder-gold-700 focus:outline-none
                     focus:border-gold-400 focus:shadow-neon-gold transition-all"
          />
          <p className="text-xs text-gold-600 mt-1">Minimum: 100,000 DNZ</p>
        </div>

        <div>
          <label className="block text-gold-400 font-mono text-sm mb-2">
            Commission Rate (%)
          </label>
          <input
            type="number"
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
            min="0"
            max="20"
            className="w-full px-4 py-3 bg-black-400/50 border border-gold-500/30 rounded-lg
                     text-gold-300 font-mono placeholder-gold-700 focus:outline-none
                     focus:border-gold-400 focus:shadow-neon-gold transition-all"
          />
        </div>

        <button
          onClick={handleRegister}
          className="w-full py-3 bg-gold-500/20 text-gold-300 rounded-lg font-orbitron
                   font-bold hover:bg-gold-500/30 transition-all duration-300
                   transform hover:scale-105 shadow-neon-gold"
        >
          REGISTER VALIDATOR
        </button>

        <div className="mt-6 space-y-2 text-sm text-gold-600">
          <p>• Validators earn rewards for securing the network</p>
          <p>• Must maintain 99% uptime to avoid slashing</p>
          <p>• Can accept delegations from other users</p>
        </div>
      </div>
    </motion.div>
  );
}