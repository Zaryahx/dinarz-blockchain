import { motion } from 'framer-motion';
import BridgeInterface from '@/components/Bridge/BridgeInterface';

export default function Bridge() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-8"
    >
      <div>
        <h1 className="text-4xl font-orbitron font-bold neon-text mb-2">
          CROSS-CHAIN BRIDGE
        </h1>
        <p className="text-gold-600 font-mono">
          Transfer DNZ between POW and POS chains seamlessly
        </p>
      </div>

      <BridgeInterface />
    </motion.div>
  );
}