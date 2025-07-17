import { motion } from 'framer-motion';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import { BanknotesIcon, TrophyIcon, FireIcon, UsersIcon } from '@heroicons/react/24/outline';
import CountUp from 'react-countup';

export default function StakingDashboard() {
  const { myStake, rewards, apy, validators } = useSelector(
    (state: RootState) => state.staking
  );

  const stats = [
    {
      label: 'My Stake',
      value: parseFloat(myStake || '0'),
      suffix: ' DNZ',
      icon: BanknotesIcon,
      color: 'from-gold-600 to-gold-400',
    },
    {
      label: 'Rewards Earned',
      value: parseFloat(rewards || '0'),
      suffix: ' DNZ',
      icon: TrophyIcon,
      color: 'from-green-600 to-gold-400',
    },
    {
      label: 'Current APY',
      value: apy || 12.5,
      suffix: '%',
      icon: FireIcon,
      color: 'from-orange-600 to-gold-400',
    },
    {
      label: 'Active Validators',
      value: validators.filter(v => v.status === 'active').length,
      icon: UsersIcon,
      color: 'from-blue-600 to-gold-400',
    },
  ];

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel p-8"
      >
        <h2 className="text-2xl font-orbitron font-bold text-gold-300 mb-6">
          Staking Overview
        </h2>

        <div className="grid grid-cols-2 gap-6">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.label}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: index * 0.1 }}
                className="relative overflow-hidden"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-5`} />
                <div className="relative bg-black-400/50 rounded-lg p-6 border border-gold-500/20">
                  <div className="flex items-center justify-between mb-3">
                    <Icon className="w-8 h-8 text-gold-400" />
                    <div className="w-16 h-1 bg-gradient-to-r from-transparent via-gold-500/50 to-transparent" />
                  </div>
                  <p className="text-gold-600 text-sm font-mono mb-1">{stat.label}</p>
                  <p className="text-2xl font-orbitron font-bold text-gold-300">
                    <CountUp
                      end={stat.value}
                      duration={2}
                      separator=","
                      decimals={stat.suffix === '%' ? 1 : 0}
                    />
                    {stat.suffix}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.2 }}
        className="glass-panel p-6"
      >
        <h3 className="text-xl font-orbitron font-bold text-gold-300 mb-4">
          Top Validators
        </h3>
        
        <div className="space-y-3">
          {validators.slice(0, 5).map((validator, index) => (
            <motion.div
              key={validator.address}
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.1 + index * 0.05 }}
              className="flex items-center justify-between p-4 bg-black-400/50 rounded-lg border border-gold-500/20"
            >
              <div>
                <p className="font-mono text-gold-300">
                  {validator.address.slice(0, 8)}...{validator.address.slice(-6)}
                </p>
                <p className="text-sm text-gold-600">
                  Commission: {validator.commission}%
                </p>
              </div>
              <div className="text-right">
                <p className="text-gold-400 font-bold">
                  {(parseFloat(validator.stake) / 1e18).toFixed(0)} DNZ
                </p>
                <p className="text-xs text-gold-600">
                  {validator.delegators} delegators
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}