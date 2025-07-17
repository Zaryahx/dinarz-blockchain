import { useCallback, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useDispatch } from 'react-redux';
import { 
  updatePowChain, 
  updatePosChain, 
  setConnected 
} from '@/store/slices/networkSlice';
import { updateHashrate, updateGPUs } from '@/store/slices/miningSlice';
import { updateValidators } from '@/store/slices/stakingSlice';
import toast from 'react-hot-toast';

export function useWebSocket() {
  const dispatch = useDispatch();
  const socketRef = useRef<Socket | null>(null);

  const connect = useCallback(() => {
    if (socketRef.current?.connected) return;

    const socket = io('ws://localhost:8336', {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      dispatch(setConnected(true));
      toast.success('Connected to blockchain network');
    });

    socket.on('disconnect', () => {
      dispatch(setConnected(false));
      toast.error('Disconnected from network');
    });

    socket.on('pow:update', (data) => {
      dispatch(updatePowChain(data));
    });

    socket.on('pos:update', (data) => {
      dispatch(updatePosChain(data));
    });

    socket.on('mining:hashrate', (data) => {
      dispatch(updateHashrate(data.hashrate));
    });

    socket.on('mining:gpus', (data) => {
      dispatch(updateGPUs(data));
    });

    socket.on('validators:update', (data) => {
      dispatch(updateValidators(data));
    });

    socket.on('block:new', (data) => {
      toast.success(`New block #${data.height} on ${data.chain} chain`);
    });

    socket.on('transaction:confirmed', (data) => {
      toast.success(`Transaction ${data.id.slice(0, 8)}... confirmed`);
    });

    socketRef.current = socket;
  }, [dispatch]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  }, []);

  const emit = useCallback((event: string, data?: any) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit(event, data);
    }
  }, []);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return { connect, disconnect, emit };
}