import { motion } from 'framer-motion';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import NetworkMonitor from '@/components/NetworkMonitor/NetworkStats';
import ChainStatus from '@/components/NetworkMonitor/ChainStatus';
import { ArrowTrendingUpIcon, CubeIcon, UsersIcon, BoltIcon } from '@heroicons/react/24/outline';
import CountUp from 'react-countup';

const statsCards = [
  {
    label: 'Total Supply',
    value: 4000000000,
    suffix: ' DNZ',
    icon: CubeIcon,
    color: 'from-gold-600 to-gold-400',
  },
  {
    label: 'Network Hashrate',
    value: 0,
    suffix: ' TH/s',
    icon: BoltIcon,
    color: 'from-orange-600 to-gold-400',
  },
  {
    label: 'Active Validators',
    value: 0,
    suffix: '',
    icon: UsersIcon,
    color: 'from-gold-500 to-yellow-400',
  },
  {
    label: 'Market Cap',
    value: 0,
    prefix: '$',
    suffix: '',
    icon: ArrowTrendingUpIcon,
    color: 'from-green-600 to-gold-400',
  },
];

export default function Dashboard() {
  const { powChain, posChain } = useSelector((state: RootState) => state.network);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-8"
    >
      <div>
        <h1 className="text-4xl font-orbitron font-bold neon-text mb-2">
          BLOCKCHAIN COMMAND CENTER
        </h1>
        <p className="text-gold-600 font-mono">
          Real-time monitoring and control interface
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((stat, index) => {
          const Icon = stat.icon;
          let value = stat.value;
          
          if (stat.label === 'Network Hashrate' && powChain) {
            value = parseInt(powChain.hashrate) / 1e12;
          } else if (stat.label === 'Active Validators' && posChain) {
            value = posChain.activeValidators || 0;
          }

          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="glass-panel p-6 relative overflow-hidden group"
            >
              <div className="absolute inset-0 bg-gradient-to-br opacity-10 group-hover:opacity-20 transition-opacity duration-300" 
                style={{ backgroundImage: `linear-gradient(135deg, var(--tw-gradient-stops))` }}
              />
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <Icon className="w-8 h-8 text-gold-400" />
                  <div className={`h-2 w-16 bg-gradient-to-r ${stat.color} rounded-full animate-pulse`} />
                </div>
                <p className="text-gold-600 text-sm font-mono mb-1">{stat.label}</p>
                <p className="text-3xl font-orbitron font-bold text-gold-300">
                  {stat.prefix}
                  <CountUp
                    end={value}
                    duration={2}
                    separator=","
                    decimals={stat.label === 'Network Hashrate' ? 2 : 0}
                  />
                  {stat.suffix}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ChainStatus chain="pow" data={powChain} />
        <ChainStatus chain="pos" data={posChain} />
      </div>

      <NetworkMonitor />
    </motion.div>
  );
}