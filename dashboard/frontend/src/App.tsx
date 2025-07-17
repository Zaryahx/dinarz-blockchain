import { Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Navigation from './components/Common/Navigation';
import Dashboard from './pages/Dashboard';
import Mining from './pages/Mining';
import Staking from './pages/Staking';
import Wallet from './pages/Wallet';
import DeFi from './pages/DeFi';
import Bridge from './pages/Bridge';
import SmartContracts from './pages/SmartContracts';
import Analytics from './pages/Analytics';
import { useWebSocket } from './hooks/useWebSocket';
import { Background3D } from './components/Common/Background3D';

function App() {
  const { connect } = useWebSocket();

  useEffect(() => {
    connect();
  }, [connect]);

  return (
    <div className="min-h-screen bg-black text-gold-400 overflow-hidden">
      <Background3D />
      <div className="relative z-10">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/mining" element={<Mining />} />
              <Route path="/staking" element={<Staking />} />
              <Route path="/wallet" element={<Wallet />} />
              <Route path="/defi" element={<DeFi />} />
              <Route path="/bridge" element={<Bridge />} />
              <Route path="/smart-contracts" element={<SmartContracts />} />
              <Route path="/analytics" element={<Analytics />} />
            </Routes>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

export default App;