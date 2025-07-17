import { motion } from 'framer-motion';
import WalletDashboard from '@/components/Wallet/WalletDashboard';

export default function Wallet() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-8"
    >
      <div>
        <h1 className="text-4xl font-orbitron font-bold neon-text mb-2">
          WALLET INTERFACE
        </h1>
        <p className="text-gold-600 font-mono">
          Manage your DNZ across both chains
        </p>
      </div>

      <WalletDashboard />
    </motion.div>
  );
}