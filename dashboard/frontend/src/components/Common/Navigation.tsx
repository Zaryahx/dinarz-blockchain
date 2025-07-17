import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  HomeIcon, 
  CpuChipIcon, 
  BanknotesIcon, 
  WalletIcon,
  ArrowsRightLeftIcon,
  CodeBracketIcon,
  ChartBarIcon,
  CubeTransparentIcon
} from '@heroicons/react/24/outline';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';

const navItems = [
  { path: '/', label: 'Dashboard', icon: HomeIcon },
  { path: '/mining', label: 'Mining', icon: CpuChipIcon },
  { path: '/staking', label: 'Staking', icon: BanknotesIcon },
  { path: '/wallet', label: 'Wallet', icon: WalletIcon },
  { path: '/defi', label: 'DeFi', icon: CubeTransparentIcon },
  { path: '/bridge', label: 'Bridge', icon: ArrowsRightLeftIcon },
  { path: '/smart-contracts', label: 'Contracts', icon: CodeBracketIcon },
  { path: '/analytics', label: 'Analytics', icon: ChartBarIcon },
];

export default function Navigation() {
  const location = useLocation();
  const { connected } = useSelector((state: RootState) => state.network);

  return (
    <nav className="relative z-50 border-b border-gold-500/20 bg-black-300/50 backdrop-blur-xl">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-20">
          <Link to="/" className="flex items-center space-x-3">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              className="w-10 h-10 bg-gold-gradient rounded-lg flex items-center justify-center"
            >
              <span className="text-black font-orbitron font-bold text-xl">D</span>
            </motion.div>
            <div>
              <h1 className="text-2xl font-orbitron font-bold neon-text">DINARZ</h1>
              <p className="text-xs text-gold-600 font-mono">BLOCKCHAIN</p>
            </div>
          </Link>

          <div className="flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className="relative group"
                >
                  <motion.div
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`
                      px-4 py-2 rounded-lg transition-all duration-300
                      ${isActive 
                        ? 'bg-gold-500/20 text-gold-300' 
                        : 'text-gold-600 hover:text-gold-400 hover:bg-gold-500/10'
                      }
                    `}
                  >
                    <div className="flex items-center space-x-2">
                      <Icon className="w-5 h-5" />
                      <span className="font-rajdhani font-medium">{item.label}</span>
                    </div>
                    {isActive && (
                      <motion.div
                        layoutId="navbar-indicator"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-gold-400"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                      />
                    )}
                  </motion.div>
                </Link>
              );
            })}
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`} />
              <span className="text-sm font-mono text-gold-600">
                {connected ? 'CONNECTED' : 'OFFLINE'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}