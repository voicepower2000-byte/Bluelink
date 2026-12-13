export type Language = 'ar' | 'en';

export type ConnectionStatus = 'disconnected' | 'waiting' | 'connected';

export type BridgeStatus = 'disconnected' | 'connected';

export type AppMode = 'host' | 'client';

export type InputMode = 'mouse' | 'touchpad';

export type RemoteErrorCode =
  | 'pinTooShort'
  | 'iframeBlocked'
  | 'permissionDenied'
  | 'captureUnsupported'
  | 'captureFailed'
  | 'peerUnavailable'
  | 'connectionTimeout'
  | 'authError'
  | 'peerError'
  | 'hostDisconnected';

export interface AuthMessage {
  type: 'auth';
  password: string;
}

export interface AuthResponseMessage {
  type: 'auth_ok' | 'auth_error';
}

export type RemoteInputMessage =
  | { type: 'mouse_move'; x: number; y: number }
  | { type: 'mouse_move_rel'; dx: number; dy: number }
  | { type: 'mouse_click'; button: 'left' | 'right'; x?: number; y?: number }
  | { type: 'mouse_double_click'; x?: number; y?: number }
  | { type: 'mouse_scroll'; deltaY: number }
  | { type: 'key_press'; key: string }
  | { type: 'text_input'; text: string };

export type ControlMessage =
  | AuthMessage
  | AuthResponseMessage
  | RemoteInputMessage;

export interface HostState {
  sessionId: string;
  pin: string;
  isHosting: boolean;
  isStarting: boolean;
  hasConnectedClient: boolean;
  bridgeStatus: BridgeStatus;
  receivedControlCount: number;
  lastControlType: string | null;
  errorCode: RemoteErrorCode | null;
}

export interface ClientState {
  partnerId: string;
  partnerPin: string;
  isConnecting: boolean;
  isConnected: boolean;
  dataChannelOpen: boolean;
  inputMode: InputMode;
  isKeyboardOpen: boolean;
  isFullscreen: boolean;
  errorCode: RemoteErrorCode | null;
}
