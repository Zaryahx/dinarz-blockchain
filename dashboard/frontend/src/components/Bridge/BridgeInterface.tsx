import { motion } from 'framer-motion';
import { useState } from 'react';
import { ArrowsRightLeftIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

export default function BridgeInterface() {
  const [amount, setAmount] = useState('');
  const [fromChain, setFromChain] = useState<'pow' | 'pos'>('pow');
  const [toChain, setToChain] = useState<'pow' | 'pos'>('pos');

  const handleSwapChains = () => {
    setFromChain(toChain);
    setToChain(fromChain);
  };

  const handleTransfer = () => {
    if (!amount || parseFloat(amount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    toast.success('Bridge transfer initiated');
  };

  const estimatedFee = parseFloat(amount || '0') * 0.001;

  return (
    <div className="max-w-2xl mx-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel p-8"
      >
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-orbitron font-bold text-gold-300">
            Cross-Chain Transfer
          </h2>
          <div className="flex items-center space-x-2 text-sm text-gold-600">
            <ArrowPathIcon className="w-4 h-4 animate-spin" />
            <span>Bridge Status: Active</span>
          </div>
        </div>

        <div className="space-y-6">
          <div className="relative">
            <div className="bg-black-400/50 rounded-lg p-6 border border-gold-500/20">
              <label className="block text-gold-400 font-mono text-sm mb-2">
                From: {fromChain.toUpperCase()} Chain
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-4 py-3 bg-black-300/50 border border-gold-500/30 rounded-lg
                         text-gold-300 font-mono text-2xl placeholder-gold-700 focus:outline-none
                         focus:border-gold-400 focus:shadow-neon-gold transition-all"
              />
              <p className="text-sm text-gold-600 mt-2">
                Balance: 1,000.00 DNZ
              </p>
            </div>

            <button
              onClick={handleSwapChains}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
                       p-3 bg-gold-500/20 rounded-full hover:bg-gold-500/30
                       transition-all duration-300 transform hover:scale-110"
            >
              <ArrowsRightLeftIcon className="w-6 h-6 text-gold-400 rotate-90" />
            </button>
          </div>

          <div className="bg-black-400/50 rounded-lg p-6 border border-gold-500/20">
            <label className="block text-gold-400 font-mono text-sm mb-2">
              To: {toChain.toUpperCase()} Chain
            </label>
            <p className="text-2xl font-orbitron font-bold text-gold-300">
              {amount ? (parseFloat(amount) - estimatedFee).toFixed(2) : '0.00'} DNZ
            </p>
            <p className="text-sm text-gold-600 mt-2">
              After bridge fee
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between text-gold-600">
              <span>Bridge Fee (0.1%)</span>
              <span className="font-mono text-gold-400">
                {estimatedFee.toFixed(4)} DNZ
              </span>
            </div>
            <div className="flex items-center justify-between text-gold-600">
              <span>Estimated Time</span>
              <span className="font-mono text-gold-400">
                ~5 minutes
              </span>
            </div>
            <div className="flex items-center justify-between text-gold-600">
              <span>Required Confirmations</span>
              <span className="font-mono text-gold-400">
                {fromChain === 'pow' ? '10 blocks' : '100 blocks'}
              </span>
            </div>
          </div>

          <button
            onClick={handleTransfer}
            className="w-full py-4 bg-gold-500/20 text-gold-300 rounded-lg font-orbitron
                     font-bold hover:bg-gold-500/30 transition-all duration-300
                     transform hover:scale-105 shadow-neon-gold text-lg"
          >
            INITIATE TRANSFER
          </button>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="glass-panel p-6 mt-6"
      >
        <h3 className="text-lg font-orbitron font-bold text-gold-300 mb-4">
          Recent Transfers
        </h3>
        <div className="space-y-3">
          {[1, 2, 3].map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-4 bg-black-400/50 rounded-lg
                       border border-gold-500/20"
            >
              <div>
                <p className="font-mono text-gold-300 text-sm">
                  POW → POS
                </p>
                <p className="text-xs text-gold-600">5 minutes ago</p>
              </div>
              <div className="text-right">
                <p className="text-gold-400 font-bold">250.00 DNZ</p>
                <p className="text-xs text-green-400">Completed</p>
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}