import { useEffect, useState } from 'react';
import { MonitorUp, Smartphone } from 'lucide-react';
import { ClientPanel } from './components/ClientPanel';
import { Header } from './components/Header';
import { HostPanel } from './components/HostPanel';
import { useLocalBridge } from './hooks/useLocalBridge';
import { useRemoteSession } from './hooks/useRemoteSession';
import { translations } from './i18n/translations';
import type {
  AppMode,
  ClientState,
  ConnectionStatus,
  HostState,
  InputMode,
  Language,
} from './types';

function generateSessionId(): string {
  const min = 100000000;
  const max = 999999999;
  return String(Math.floor(Math.random() * (max - min + 1)) + min);
}

function generatePin(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function App() {
  const [language, setLanguage] = useState<Language>('ar');
  const [activeMode, setActiveMode] = useState<AppMode>('host');

  const [sessionId] = useState<string>(() => generateSessionId());
  const [hostPin, setHostPin] = useState<string>(() => generatePin());

  const [partnerId, setPartnerId] = useState<string>('');
  const [partnerPin, setPartnerPin] = useState<string>('');
  const [inputMode, setInputMode] = useState<InputMode>('mouse');
  const [isKeyboardOpen, setIsKeyboardOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const { bridgeStatus, reconnectBridge, forwardToBridge } = useLocalBridge(
    activeMode === 'host',
  );

  const {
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
  } = useRemoteSession(hostPin, {
    onControlMessage: forwardToBridge,
  });

  useEffect(() => {
    const dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language]);

  const t = translations[language];

  const hostState: HostState = {
    sessionId,
    pin: hostPin,
    isHosting,
    isStarting: isStartingHost,
    hasConnectedClient,
    bridgeStatus,
    receivedControlCount,
    lastControlType,
    errorCode: hostErrorCode,
  };

  const clientState: ClientState = {
    partnerId,
    partnerPin,
    isConnecting: isConnectingClient,
    isConnected: isConnectedClient,
    dataChannelOpen,
    inputMode,
    isKeyboardOpen,
    isFullscreen,
    errorCode: clientErrorCode,
  };

  const connectionStatus: ConnectionStatus =
    isConnectedClient || hasConnectedClient
      ? 'connected'
      : isHosting || isStartingHost || isConnectingClient
        ? 'waiting'
        : 'disconnected';

  const handleToggleLanguage = () => {
    setLanguage((prev) => (prev === 'ar' ? 'en' : 'ar'));
  };

  const handlePinChange = (nextPin: string) => {
    clearHostError();
    setHostPin(nextPin);
  };

  const handleRegeneratePin = () => {
    clearHostError();
    setHostPin(generatePin());
  };

  const handleToggleHosting = () => {
    if (isHosting) {
      stopHosting();
    } else {
      void startHosting(sessionId, hostPin);
    }
  };

  const handleConnect = () => {
    connectToHost(partnerId, partnerPin);
  };

  const handleDisconnect = () => {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    disconnect();
    setIsKeyboardOpen(false);
    setIsFullscreen(false);
  };

  const handleModeSwitch = (nextMode: AppMode) => {
    if (nextMode === activeMode) return;
    if (nextMode === 'host') {
      clearHostError();
    } else {
      clearClientError();
    }
    setActiveMode(nextMode);
  };

  return (
    <div
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]"
    >
      <Header
        language={language}
        onToggleLanguage={handleToggleLanguage}
        connectionStatus={connectionStatus}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <nav
          aria-label="Mode selection"
          className="mb-6 sm:mb-8 inline-flex w-full sm:w-auto p-1.5 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE]/80"
        >
          <button
            type="button"
            onClick={() => handleModeSwitch('host')}
            aria-pressed={activeMode === 'host'}
            className={`flex-1 sm:flex-initial min-h-[44px] px-4 sm:px-6 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMode === 'host'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-[#1E3A8A] hover:bg-white/60'
            }`}
          >
            <MonitorUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.tabs.host}</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('client')}
            aria-pressed={activeMode === 'client'}
            className={`flex-1 sm:flex-initial min-h-[44px] px-4 sm:px-6 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeMode === 'client'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-[#1E3A8A] hover:bg-white/60'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.tabs.client}</span>
          </button>
        </nav>

        {activeMode === 'host' ? (
          <HostPanel
            language={language}
            hostState={hostState}
            localStream={localStream}
            onPinChange={handlePinChange}
            onRegeneratePin={handleRegeneratePin}
            onToggleHosting={handleToggleHosting}
            onReconnectBridge={reconnectBridge}
          />
        ) : (
          <ClientPanel
            language={language}
            clientState={clientState}
            remoteStream={remoteStream}
            onPartnerIdChange={setPartnerId}
            onPartnerPinChange={setPartnerPin}
            onConnect={handleConnect}
            onDisconnect={handleDisconnect}
            onToggleInputMode={setInputMode}
            onToggleKeyboard={() => setIsKeyboardOpen((prev) => !prev)}
            onSetFullscreen={setIsFullscreen}
            onSendControlMessage={sendControlMessage}
            onClearError={clearClientError}
          />
        )}
      </main>
    </div>
  );
}
