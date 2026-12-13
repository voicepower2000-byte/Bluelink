import { useCallback, useEffect, useRef, useState } from 'react';
import type { BridgeStatus, ControlMessage } from '../types';

const BRIDGE_URLS = ['ws://127.0.0.1:8765', 'ws://localhost:8765'] as const;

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

  const connectWithFallback = useCallback(
    (urlIndex = 0) => {
      if (!enabled || typeof window === 'undefined' || typeof WebSocket === 'undefined') {
        return;
      }

      const targetUrl = BRIDGE_URLS[urlIndex];
      if (!targetUrl) {
        if (mountedRef.current) {
          setBridgeStatus('disconnected');
        }
        return;
      }

      closeSocket();

      try {
        const ws = new WebSocket(targetUrl);
        wsRef.current = ws;
        let didOpen = false;
        let fellBack = false;

        const tryNextUrl = () => {
          if (fellBack || !mountedRef.current || wsRef.current !== ws) return;
          if (!didOpen && urlIndex + 1 < BRIDGE_URLS.length) {
            fellBack = true;
            connectWithFallback(urlIndex + 1);
            return;
          }
          wsRef.current = null;
          setBridgeStatus('disconnected');
        };

        ws.onopen = () => {
          if (!mountedRef.current || wsRef.current !== ws) return;
          didOpen = true;
          setBridgeStatus('connected');
        };

        ws.onclose = () => {
          tryNextUrl();
        };

        ws.onerror = () => {
          tryNextUrl();
        };
      } catch {
        if (urlIndex + 1 < BRIDGE_URLS.length) {
          connectWithFallback(urlIndex + 1);
        } else if (mountedRef.current) {
          setBridgeStatus('disconnected');
        }
      }
    },
    [closeSocket, enabled],
  );

  useEffect(() => {
    mountedRef.current = true;
    if (enabled) {
      connectWithFallback(0);
    } else {
      closeSocket();
      setBridgeStatus('disconnected');
    }

    return () => {
      mountedRef.current = false;
      closeSocket();
    };
  }, [closeSocket, connectWithFallback, enabled]);

  const reconnectBridge = useCallback(() => {
    connectWithFallback(0);
  }, [connectWithFallback]);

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
