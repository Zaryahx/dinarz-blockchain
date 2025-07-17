import { motion } from 'framer-motion';

export default function DeFi() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-8"
    >
      <div>
        <h1 className="text-4xl font-orbitron font-bold neon-text mb-2">
          DEFI TERMINAL
        </h1>
        <p className="text-gold-600 font-mono">
          Trade, provide liquidity, and earn yield
        </p>
      </div>

      <div className="glass-panel p-8">
        <p className="text-gold-400 text-center">DeFi features coming soon...</p>
      </div>
    </motion.div>
  );
}