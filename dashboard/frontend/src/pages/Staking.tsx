import { motion } from 'framer-motion';
import StakingDashboard from '@/components/Staking/StakingDashboard';
import ValidatorRegistration from '@/components/Staking/ValidatorRegistration';

export default function Staking() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-8"
    >
      <div>
        <h1 className="text-4xl font-orbitron font-bold neon-text mb-2">
          STAKING COMMAND CENTER
        </h1>
        <p className="text-gold-600 font-mono">
          Stake DNZ and earn rewards through Proof of Stake validation
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <StakingDashboard />
        </div>
        <div>
          <ValidatorRegistration />
        </div>
      </div>
    </motion.div>
  );
}