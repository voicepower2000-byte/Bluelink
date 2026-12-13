import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection, type MediaConnection } from 'peerjs';
import type { ControlMessage, RemoteErrorCode } from '../types';

const PEER_NAMESPACE = 'bluelink-remote-v1-';
const CONNECTION_TIMEOUT_MS = 15000;

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const FATAL_HOST_PEER_ERRORS = new Set([
  'unavailable-id',
  'invalid-id',
  'browser-incompatible',
  'ssl-unavailable',
]);

export function buildNamespacedPeerId(rawId: string): string {
  const clean9DigitId = rawId.replace(/\D/g, '').slice(0, 9);
  return `${PEER_NAMESPACE}${clean9DigitId}`;
}

function mapDisplayMediaError(err: unknown): RemoteErrorCode {
  const errorName = err instanceof Error ? err.name : '';
  const errorMessage = err instanceof Error ? err.message.toLowerCase() : '';
  const isInIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  if (
    errorMessage.includes('display-capture') ||
    errorMessage.includes('permissions policy') ||
    (isInIframe && (errorName === 'NotAllowedError' || errorName === 'SecurityError'))
  ) {
    return 'iframeBlocked';
  }

  if (errorName === 'NotAllowedError' || errorName === 'AbortError') {
    return 'permissionDenied';
  }

  if (errorName === 'NotSupportedError' || errorName === 'TypeError') {
    return 'captureUnsupported';
  }

  return 'captureFailed';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isOptionalCoordinate(value: unknown): boolean {
  return value === undefined || isFiniteNumber(value);
}

function isControlMessage(value: unknown): value is ControlMessage {
  if (!value || typeof value !== 'object') return false;
  const msg = value as Record<string, unknown>;

  switch (msg.type) {
    case 'auth':
      return typeof msg.password === 'string';
    case 'auth_ok':
    case 'auth_error':
      return true;
    case 'mouse_move':
      return isFiniteNumber(msg.x) && isFiniteNumber(msg.y);
    case 'mouse_move_rel':
      return isFiniteNumber(msg.dx) && isFiniteNumber(msg.dy);
    case 'mouse_click':
      return (
        (msg.button === 'left' || msg.button === 'right') &&
        isOptionalCoordinate(msg.x) &&
        isOptionalCoordinate(msg.y)
      );
    case 'mouse_double_click':
      return isOptionalCoordinate(msg.x) && isOptionalCoordinate(msg.y);
    case 'mouse_scroll':
      return isFiniteNumber(msg.deltaY);
    case 'key_press':
      return typeof msg.key === 'string' && msg.key.length > 0 && msg.key.length <= 32;
    case 'text_input':
      return typeof msg.text === 'string' && msg.text.length > 0 && msg.text.length <= 2000;
    default:
      return false;
  }
}

export interface UseRemoteSessionOptions {
  onControlMessage?: (msg: ControlMessage) => void;
}

export interface UseRemoteSessionReturn {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isStartingHost: boolean;
  isHosting: boolean;
  hasConnectedClient: boolean;
  receivedControlCount: number;
  lastControlType: string | null;
  hostErrorCode: RemoteErrorCode | null;
  isConnectingClient: boolean;
  isConnectedClient: boolean;
  dataChannelOpen: boolean;
  clientErrorCode: RemoteErrorCode | null;
  startHosting: (sessionId: string, pin: string) => Promise<void>;
  stopHosting: () => void;
  connectToHost: (partnerId: string, password: string) => void;
  sendControlMessage: (msg: ControlMessage) => void;
  disconnect: (preserveClientError?: RemoteErrorCode | null) => void;
  clearHostError: () => void;
  clearClientError: () => void;
}

export function useRemoteSession(
  currentHostPin: string,
  options?: UseRemoteSessionOptions,
): UseRemoteSessionReturn {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const [isStartingHost, setIsStartingHost] = useState(false);
  const [isHosting, setIsHosting] = useState(false);
  const [hasConnectedClient, setHasConnectedClient] = useState(false);
  const [receivedControlCount, setReceivedControlCount] = useState(0);
  const [lastControlType, setLastControlType] = useState<string | null>(null);
  const [hostErrorCode, setHostErrorCode] = useState<RemoteErrorCode | null>(null);

  const [isConnectingClient, setIsConnectingClient] = useState(false);
  const [isConnectedClient, setIsConnectedClient] = useState(false);
  const [dataChannelOpen, setDataChannelOpen] = useState(false);
  const [clientErrorCode, setClientErrorCode] = useState<RemoteErrorCode | null>(null);

  const hostPinRef = useRef(currentHostPin);
  hostPinRef.current = currentHostPin;

  const onControlMessageRef = useRef(options?.onControlMessage);
  onControlMessageRef.current = options?.onControlMessage;

  const hostPeerRef = useRef<Peer | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const hostDataConnRef = useRef<DataConnection | null>(null);
  const hostMediaCallRef = useRef<MediaConnection | null>(null);
  const hostOpenedRef = useRef(false);
  const hostHasConnectedClientRef = useRef(false);

  const clientPeerRef = useRef<Peer | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const clientDataConnRef = useRef<DataConnection | null>(null);
  const clientMediaCallRef = useRef<MediaConnection | null>(null);
  const clientTimeoutRef = useRef<number | null>(null);
  const clientConnectedRef = useRef(false);
  const intentionalCloseRef = useRef(false);

  const clearClientTimeout = useCallback(() => {
    if (clientTimeoutRef.current !== null) {
      window.clearTimeout(clientTimeoutRef.current);
      clientTimeoutRef.current = null;
    }
  }, []);

  const stopMediaStream = useCallback((stream: MediaStream | null) => {
    if (!stream) return;
    stream.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
  }, []);

  const cleanupHostResources = useCallback(() => {
    hostOpenedRef.current = false;
    hostHasConnectedClientRef.current = false;

    if (hostMediaCallRef.current) {
      hostMediaCallRef.current.close();
      hostMediaCallRef.current = null;
    }
    if (hostDataConnRef.current) {
      hostDataConnRef.current.close();
      hostDataConnRef.current = null;
    }
    if (hostPeerRef.current) {
      hostPeerRef.current.destroy();
      hostPeerRef.current = null;
    }
    stopMediaStream(localStreamRef.current);
    localStreamRef.current = null;
    setLocalStream(null);
    setIsStartingHost(false);
    setIsHosting(false);
    setHasConnectedClient(false);
    setReceivedControlCount(0);
    setLastControlType(null);
  }, [stopMediaStream]);

  const cleanupClientResources = useCallback(() => {
    clearClientTimeout();
    clientConnectedRef.current = false;

    if (clientMediaCallRef.current) {
      clientMediaCallRef.current.close();
      clientMediaCallRef.current = null;
    }
    if (clientDataConnRef.current) {
      clientDataConnRef.current.close();
      clientDataConnRef.current = null;
    }
    if (clientPeerRef.current) {
      clientPeerRef.current.destroy();
      clientPeerRef.current = null;
    }
    stopMediaStream(remoteStreamRef.current);
    remoteStreamRef.current = null;
    setRemoteStream(null);
    setDataChannelOpen(false);
    setIsConnectingClient(false);
    setIsConnectedClient(false);
  }, [clearClientTimeout, stopMediaStream]);

  const stopHosting = useCallback(() => {
    intentionalCloseRef.current = true;
    cleanupHostResources();
    setHostErrorCode(null);
  }, [cleanupHostResources]);

  const disconnect = useCallback(
    (preserveClientError: RemoteErrorCode | null = null) => {
      intentionalCloseRef.current = true;
      cleanupHostResources();
      cleanupClientResources();
      setClientErrorCode(preserveClientError);
    },
    [cleanupClientResources, cleanupHostResources],
  );

  const sendControlMessage = useCallback((msg: ControlMessage) => {
    const conn = clientDataConnRef.current;
    if (conn && conn.open) {
      conn.send(msg);
    }
  }, []);

  const startHosting = useCallback(
    async (sessionId: string, pin: string) => {
      if (pin.trim().length < 4) {
        setHostErrorCode('pinTooShort');
        return;
      }

      intentionalCloseRef.current = true;
      cleanupClientResources();
      cleanupHostResources();
      intentionalCloseRef.current = false;

      hostPinRef.current = pin;
      setHostErrorCode(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getDisplayMedia !== 'function'
      ) {
        setHostErrorCode('captureUnsupported');
        return;
      }

      setIsStartingHost(true);

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 30, max: 30 } },
          audio: false,
        });
      } catch (err) {
        setIsStartingHost(false);
        setHostErrorCode(mapDisplayMediaError(err));
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          cleanupHostResources();
        };
      }

      const hostPeerId = buildNamespacedPeerId(sessionId);
      const peer = new Peer(hostPeerId, {
        config: ICE_CONFIG,
      });
      hostPeerRef.current = peer;

      peer.on('open', () => {
        if (hostPeerRef.current !== peer) return;
        hostOpenedRef.current = true;
        setIsStartingHost(false);
        setIsHosting(true);
      });

      peer.on('connection', (conn) => {
        let authenticated = false;

        const authTimeoutId = window.setTimeout(() => {
          if (!authenticated && conn.open) {
            conn.close();
          }
        }, 10000);

        conn.on('data', (rawData) => {
          if (!isControlMessage(rawData)) {
            return;
          }

          if (!authenticated) {
            if (rawData.type !== 'auth') {
              return;
            }

            window.clearTimeout(authTimeoutId);
            const expectedPin = hostPinRef.current.trim().toUpperCase();
            const receivedPin = rawData.password.trim().toUpperCase();

            if (expectedPin.length >= 4 && receivedPin === expectedPin) {
              authenticated = true;
              conn.send({ type: 'auth_ok' });

              if (hostMediaCallRef.current) {
                hostMediaCallRef.current.close();
              }
              if (hostDataConnRef.current && hostDataConnRef.current !== conn) {
                hostDataConnRef.current.close();
              }

              hostDataConnRef.current = conn;
              const call = peer.call(conn.peer, stream);
              hostMediaCallRef.current = call;
              hostHasConnectedClientRef.current = true;
              setHasConnectedClient(true);

              const handleClientLeft = () => {
                if (hostMediaCallRef.current === call) {
                  hostMediaCallRef.current = null;
                }
                if (hostDataConnRef.current === conn) {
                  hostDataConnRef.current = null;
                }
                if (!hostMediaCallRef.current && !hostDataConnRef.current) {
                  hostHasConnectedClientRef.current = false;
                  setHasConnectedClient(false);
                }
              };

              call.on('close', handleClientLeft);
              call.on('error', handleClientLeft);
              conn.on('close', handleClientLeft);
            } else {
              conn.send({ type: 'auth_error' });
              window.setTimeout(() => {
                if (conn.open) {
                  conn.close();
                }
              }, 150);
            }
            return;
          }

          if (
            rawData.type !== 'auth' &&
            rawData.type !== 'auth_ok' &&
            rawData.type !== 'auth_error'
          ) {
            setReceivedControlCount((prev) => prev + 1);
            setLastControlType(rawData.type);
            onControlMessageRef.current?.(rawData);
          }
        });

        conn.on('close', () => {
          window.clearTimeout(authTimeoutId);
        });
      });

      peer.on('error', (err) => {
        if (hostPeerRef.current !== peer) return;
        const peerErrorType = (err as { type?: string }).type ?? '';

        if (
          hostHasConnectedClientRef.current &&
          !peer.destroyed &&
          !FATAL_HOST_PEER_ERRORS.has(peerErrorType)
        ) {
          return;
        }

        if (
          !hostOpenedRef.current ||
          peer.destroyed ||
          FATAL_HOST_PEER_ERRORS.has(peerErrorType)
        ) {
          cleanupHostResources();
          setHostErrorCode('peerError');
        }
      });
    },
    [cleanupClientResources, cleanupHostResources],
  );

  const connectToHost = useCallback(
    (partnerId: string, password: string) => {
      intentionalCloseRef.current = true;
      cleanupHostResources();
      cleanupClientResources();
      intentionalCloseRef.current = false;

      const targetPeerId = buildNamespacedPeerId(partnerId);
      setClientErrorCode(null);
      setDataChannelOpen(false);
      setIsConnectingClient(true);

      const peer = new Peer({
        config: ICE_CONFIG,
      });
      clientPeerRef.current = peer;

      let settledError = false;

      const failAndCleanup = (code: RemoteErrorCode) => {
        if (settledError) return;
        settledError = true;
        cleanupClientResources();
        setClientErrorCode(code);
      };

      clientTimeoutRef.current = window.setTimeout(() => {
        if (!clientConnectedRef.current) {
          failAndCleanup('connectionTimeout');
        }
      }, CONNECTION_TIMEOUT_MS);

      peer.on('open', () => {
        if (clientPeerRef.current !== peer) return;

        const conn = peer.connect(targetPeerId, {
          reliable: true,
          serialization: 'json',
        });
        clientDataConnRef.current = conn;

        conn.on('open', () => {
          if (clientPeerRef.current !== peer) return;
          setDataChannelOpen(true);
          conn.send({ type: 'auth', password });
        });

        conn.on('data', (rawData) => {
          if (!isControlMessage(rawData)) return;
          if (rawData.type === 'auth_error') {
            failAndCleanup('authError');
          }
        });

        conn.on('error', () => {
          if (clientPeerRef.current !== peer) return;
          setDataChannelOpen(false);
          if (!clientConnectedRef.current) {
            failAndCleanup('peerError');
          }
        });

        conn.on('close', () => {
          if (clientPeerRef.current !== peer) return;
          setDataChannelOpen(false);
          if (intentionalCloseRef.current || settledError) return;
          if (!clientConnectedRef.current) {
            failAndCleanup('peerUnavailable');
          }
        });
      });

      peer.on('call', (call) => {
        if (clientPeerRef.current !== peer || call.peer !== targetPeerId) {
          call.close();
          return;
        }

        clientMediaCallRef.current = call;
        call.answer();

        call.on('stream', (stream) => {
          if (clientPeerRef.current !== peer) return;
          clearClientTimeout();
          clientConnectedRef.current = true;
          remoteStreamRef.current = stream;
          setRemoteStream(stream);
          setDataChannelOpen(Boolean(clientDataConnRef.current?.open));
          setIsConnectingClient(false);
          setIsConnectedClient(true);
          setClientErrorCode(null);

          const videoTrack = stream.getVideoTracks()[0];
          if (videoTrack) {
            videoTrack.onended = () => {
              if (!intentionalCloseRef.current) {
                cleanupClientResources();
                setClientErrorCode('hostDisconnected');
              }
            };
          }
        });

        call.on('close', () => {
          if (intentionalCloseRef.current || settledError) return;
          if (clientConnectedRef.current) {
            cleanupClientResources();
            setClientErrorCode('hostDisconnected');
          }
        });

        call.on('error', () => {
          if (!intentionalCloseRef.current) {
            failAndCleanup('peerError');
          }
        });
      });

      peer.on('error', (err) => {
        if (clientPeerRef.current !== peer) return;
        const peerErrorType = (err as { type?: string }).type;
        if (peerErrorType === 'peer-unavailable') {
          failAndCleanup('peerUnavailable');
        } else {
          failAndCleanup('peerError');
        }
      });
    },
    [clearClientTimeout, cleanupClientResources, cleanupHostResources],
  );

  const clearHostError = useCallback(() => setHostErrorCode(null), []);
  const clearClientError = useCallback(() => setClientErrorCode(null), []);

  useEffect(() => {
    return () => {
      intentionalCloseRef.current = true;
      cleanupHostResources();
      cleanupClientResources();
    };
  }, [cleanupClientResources, cleanupHostResources]);

  return {
    localStream,
    remoteStream,
    isStartingHost,
    isHosting,
    hasConnectedClient,
    receivedControlCount,
    lastControlType,
    hostErrorCode,
    isConnectingClient,
    isConnectedClient,
    dataChannelOpen,
    clientErrorCode,
    startHosting,
    stopHosting,
    connectToHost,
    sendControlMessage,
    disconnect,
    clearHostError,
    clearClientError,
  };
}
