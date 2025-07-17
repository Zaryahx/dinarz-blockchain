import { motion } from 'framer-motion';
import { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/store';
import { connectWallet, disconnectWallet } from '@/store/slices/walletSlice';
import { WalletIcon, ArrowUpIcon, ArrowDownIcon, ClipboardDocumentIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

export default function WalletDashboard() {
  const dispatch = useDispatch();
  const { address, connected, balance } = useSelector((state: RootState) => state.wallet);
  const [showSend, setShowSend] = useState(false);
  const [showReceive, setShowReceive] = useState(false);

  const handleConnect = async () => {
    try {
      const mockAddress = 'DZ' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      dispatch(connectWallet({
        address: mockAddress,
        provider: null,
        signer: null,
      }));
      toast.success('Wallet connected successfully');
    } catch (error) {
      toast.error('Failed to connect wallet');
    }
  };

  const handleDisconnect = () => {
    dispatch(disconnectWallet());
    toast.success('Wallet disconnected');
  };

  const copyAddress = () => {
    if (address) {
      navigator.clipboard.writeText(address);
      toast.success('Address copied to clipboard');
    }
  };

  if (!connected) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel p-12 text-center"
      >
        <WalletIcon className="w-16 h-16 text-gold-400 mx-auto mb-6" />
        <h2 className="text-2xl font-orbitron font-bold text-gold-300 mb-4">
          Connect Your Wallet
        </h2>
        <p className="text-gold-600 mb-8">
          Connect your wallet to view balances and make transactions
        </p>
        <button
          onClick={handleConnect}
          className="px-8 py-3 bg-gold-500/20 text-gold-300 rounded-lg font-orbitron
                   font-bold hover:bg-gold-500/30 transition-all duration-300
                   transform hover:scale-105 shadow-neon-gold"
        >
          CONNECT WALLET
        </button>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8"
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-orbitron font-bold text-gold-300">
            Wallet Overview
          </h2>
          <button
            onClick={handleDisconnect}
            className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg font-mono text-sm
                     hover:bg-red-500/30 transition-all"
          >
            Disconnect
          </button>
        </div>

        <div className="bg-black-400/50 rounded-lg p-6 mb-6">
          <p className="text-gold-600 text-sm font-mono mb-2">Wallet Address</p>
          <div className="flex items-center justify-between">
            <p className="font-mono text-gold-300">
              {address?.slice(0, 12)}...{address?.slice(-10)}
            </p>
            <button
              onClick={copyAddress}
              className="p-2 hover:bg-gold-500/20 rounded-lg transition-all"
            >
              <ClipboardDocumentIcon className="w-5 h-5 text-gold-400" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="bg-black-400/50 rounded-lg p-6">
            <p className="text-gold-600 text-sm font-mono mb-2">POW Chain Balance</p>
            <p className="text-3xl font-orbitron font-bold text-gold-300">
              {parseFloat(balance.pow).toFixed(2)} DNZ
            </p>
          </div>
          <div className="bg-black-400/50 rounded-lg p-6">
            <p className="text-gold-600 text-sm font-mono mb-2">POS Chain Balance</p>
            <p className="text-3xl font-orbitron font-bold text-gold-300">
              {parseFloat(balance.pos).toFixed(2)} DNZ
            </p>
          </div>
        </div>

        <div className="flex gap-4 mt-6">
          <button
            onClick={() => setShowSend(!showSend)}
            className="flex-1 py-3 bg-gold-500/20 text-gold-300 rounded-lg font-orbitron
                     font-bold hover:bg-gold-500/30 transition-all duration-300
                     transform hover:scale-105 flex items-center justify-center space-x-2"
          >
            <ArrowUpIcon className="w-5 h-5" />
            <span>SEND</span>
          </button>
          <button
            onClick={() => setShowReceive(!showReceive)}
            className="flex-1 py-3 bg-gold-500/20 text-gold-300 rounded-lg font-orbitron
                     font-bold hover:bg-gold-500/30 transition-all duration-300
                     transform hover:scale-105 flex items-center justify-center space-x-2"
          >
            <ArrowDownIcon className="w-5 h-5" />
            <span>RECEIVE</span>
          </button>
        </div>
      </motion.div>

      {showSend && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-6"
        >
          <h3 className="text-xl font-orbitron font-bold text-gold-300 mb-4">
            Send DNZ
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-gold-400 font-mono text-sm mb-2">
                Recipient Address
              </label>
              <input
                type="text"
                placeholder="Enter recipient address"
                className="w-full px-4 py-3 bg-black-400/50 border border-gold-500/30 rounded-lg
                         text-gold-300 font-mono placeholder-gold-700 focus:outline-none
                         focus:border-gold-400 focus:shadow-neon-gold transition-all"
              />
            </div>
            <div>
              <label className="block text-gold-400 font-mono text-sm mb-2">
                Amount (DNZ)
              </label>
              <input
                type="number"
                placeholder="0.00"
                className="w-full px-4 py-3 bg-black-400/50 border border-gold-500/30 rounded-lg
                         text-gold-300 font-mono placeholder-gold-700 focus:outline-none
                         focus:border-gold-400 focus:shadow-neon-gold transition-all"
              />
            </div>
            <button
              className="w-full py-3 bg-green-500/20 text-green-400 rounded-lg font-orbitron
                       font-bold hover:bg-green-500/30 transition-all duration-300"
            >
              SEND TRANSACTION
            </button>
          </div>
        </motion.div>
      )}

      {showReceive && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel p-6 text-center"
        >
          <h3 className="text-xl font-orbitron font-bold text-gold-300 mb-4">
            Receive DNZ
          </h3>
          <div className="bg-white p-4 rounded-lg inline-block mb-4">
            <div className="w-48 h-48 bg-black" />
          </div>
          <p className="font-mono text-gold-300 text-sm break-all">
            {address}
          </p>
        </motion.div>
      )}
    </div>
  );
}