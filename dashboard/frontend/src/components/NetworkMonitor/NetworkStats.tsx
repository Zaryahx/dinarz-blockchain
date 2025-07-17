import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { GlobeAltIcon, ServerIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

interface Node {
  id: string;
  location: string;
  latency: number;
  status: 'active' | 'syncing' | 'offline';
}

export default function NetworkMonitor() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);

  useEffect(() => {
    const mockNodes: Node[] = [
      { id: '1', location: 'New York', latency: 12, status: 'active' },
      { id: '2', location: 'London', latency: 45, status: 'active' },
      { id: '3', location: 'Tokyo', latency: 78, status: 'syncing' },
      { id: '4', location: 'Singapore', latency: 65, status: 'active' },
      { id: '5', location: 'Frankfurt', latency: 38, status: 'active' },
    ];
    setNodes(mockNodes);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="glass-panel p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-orbitron font-bold text-gold-300 flex items-center space-x-3">
          <GlobeAltIcon className="w-8 h-8" />
          <span>GLOBAL NETWORK STATUS</span>
        </h3>
        <button className="p-2 rounded-lg bg-gold-500/20 hover:bg-gold-500/30 transition-colors">
          <ArrowPathIcon className="w-5 h-5 text-gold-400" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="relative h-64 bg-black-400/50 rounded-lg overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-48 h-48">
              <div className="absolute inset-0 rounded-full border-2 border-gold-500/20 animate-ping" />
              <div className="absolute inset-0 rounded-full border-2 border-gold-500/40 animate-ping animation-delay-200" />
              <div className="absolute inset-0 rounded-full border-2 border-gold-500/60 animate-ping animation-delay-400" />
              <GlobeAltIcon className="w-full h-full text-gold-400 animate-spin-slow" />
              
              {nodes.map((node, index) => {
                const angle = (index * 360) / nodes.length;
                const x = 50 + 40 * Math.cos((angle * Math.PI) / 180);
                const y = 50 + 40 * Math.sin((angle * Math.PI) / 180);
                
                return (
                  <motion.div
                    key={node.id}
                    className="absolute w-3 h-3 cursor-pointer"
                    style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)' }}
                    whileHover={{ scale: 1.5 }}
                    onClick={() => setSelectedNode(node)}
                  >
                    <div className={`
                      w-full h-full rounded-full animate-pulse
                      ${node.status === 'active' ? 'bg-green-500' : 
                        node.status === 'syncing' ? 'bg-yellow-500' : 'bg-red-500'}
                    `} />
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm font-mono">
            <span className="text-gold-600">ACTIVE NODES</span>
            <span className="text-gold-400">{nodes.filter(n => n.status === 'active').length}</span>
          </div>
          
          {nodes.map((node) => (
            <motion.div
              key={node.id}
              whileHover={{ x: 5 }}
              className={`
                p-3 rounded-lg bg-black-400/50 border cursor-pointer transition-all
                ${selectedNode?.id === node.id ? 'border-gold-400' : 'border-gold-500/20'}
              `}
              onClick={() => setSelectedNode(node)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <ServerIcon className="w-5 h-5 text-gold-600" />
                  <div>
                    <p className="text-gold-300 font-medium">{node.location}</p>
                    <p className="text-xs text-gold-600">ID: {node.id}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gold-400">{node.latency}ms</p>
                  <p className={`text-xs ${
                    node.status === 'active' ? 'text-green-400' : 
                    node.status === 'syncing' ? 'text-yellow-400' : 'text-red-400'
                  }`}>
                    {node.status.toUpperCase()}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}