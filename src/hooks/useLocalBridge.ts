import { useCallback, useEffect, useRef, useState } from 'react';
import type { BridgeStatus, ControlMessage } from '../types';

const BRIDGE_WS_URL = 'ws://127.0.0.1:8765';

export interface UseLocalBridgeReturn {
  bridgeStatus: BridgeStatus;
  reconnectBridge: () => void;
  forwardToBridge: (msg: ControlMessage) => void;
}

export function useLocalBridge(enabled: boolean): UseLocalBridgeReturn {
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus>('disconnected');
  const wsRef = useRef<WebSocket | null>(null);
  const mountedRef = useRef(true);

  const closeSocket = useCallback(() => {
    const existing = wsRef.current;
    if (!existing) return;
    existing.onopen = null;
    existing.onclose = null;
    existing.onerror = null;
    existing.onmessage = null;
    try {
      if (
        existing.readyState === WebSocket.OPEN ||
        existing.readyState === WebSocket.CONNECTING
      ) {
        existing.close();
      }
    } catch {
      // Ignore WebSocket teardown errors
    }
    wsRef.current = null;
  }, []);

  const connect = useCallback(() => {
    if (!enabled || typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      return;
    }

    closeSocket();

    try {
      const ws = new WebSocket(BRIDGE_WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current || wsRef.current !== ws) return;
        setBridgeStatus('connected');
      };

      ws.onclose = () => {
        if (!mountedRef.current || wsRef.current !== ws) return;
        wsRef.current = null;
        setBridgeStatus('disconnected');
      };

      ws.onerror = () => {
        if (!mountedRef.current || wsRef.current !== ws) return;
        setBridgeStatus('disconnected');
      };
    } catch {
      if (mountedRef.current) {
        setBridgeStatus('disconnected');
      }
    }
  }, [closeSocket, enabled]);

  useEffect(() => {
    mountedRef.current = true;
    if (enabled) {
      connect();
    } else {
      closeSocket();
      setBridgeStatus('disconnected');
    }

    return () => {
      mountedRef.current = false;
      closeSocket();
    };
  }, [closeSocket, connect, enabled]);

  const reconnectBridge = useCallback(() => {
    connect();
  }, [connect]);

  const forwardToBridge = useCallback((msg: ControlMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore transient send errors
    }
  }, []);

  return {
    bridgeStatus,
    reconnectBridge,
    forwardToBridge,
  };
}
