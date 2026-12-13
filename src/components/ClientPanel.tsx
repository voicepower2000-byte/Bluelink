import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import type { ClientState, ControlMessage, InputMode, Language } from '../types';
import { translations } from '../i18n/translations';
import { formatSessionId } from './HostPanel';
import { RemoteViewer } from './RemoteViewer';

interface ClientPanelProps {
  language: Language;
  clientState: ClientState;
  remoteStream: MediaStream | null;
  onPartnerIdChange: (nextId: string) => void;
  onPartnerPinChange: (nextPin: string) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onToggleInputMode: (mode: InputMode) => void;
  onToggleKeyboard: () => void;
  onSetFullscreen: (isFullscreen: boolean) => void;
  onSendControlMessage: (msg: ControlMessage) => void;
  onClearError: () => void;
}

export function ClientPanel({
  language,
  clientState,
  remoteStream,
  onPartnerIdChange,
  onPartnerPinChange,
  onConnect,
  onDisconnect,
  onToggleInputMode,
  onToggleKeyboard,
  onSetFullscreen,
  onSendControlMessage,
  onClearError,
}: ClientPanelProps) {
  const t = translations[language];
  const [showPin, setShowPin] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (clientState.isConnected) {
    return (
      <RemoteViewer
        language={language}
        partnerId={clientState.partnerId}
        remoteStream={remoteStream}
        dataChannelOpen={clientState.dataChannelOpen}
        inputMode={clientState.inputMode}
        isKeyboardOpen={clientState.isKeyboardOpen}
        isFullscreen={clientState.isFullscreen}
        onToggleInputMode={onToggleInputMode}
        onToggleKeyboard={onToggleKeyboard}
        onSetFullscreen={onSetFullscreen}
        onSendControlMessage={onSendControlMessage}
        onDisconnect={onDisconnect}
      />
    );
  }

  const handlePartnerIdInput = (value: string) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 9);
    setValidationError(null);
    onClearError();
    onPartnerIdChange(digitsOnly);
  };

  const handlePartnerPinInput = (value: string) => {
    const sanitized = value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
    setValidationError(null);
    onClearError();
    onPartnerPinChange(sanitized);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (clientState.isConnecting) return;

    if (clientState.partnerId.length !== 9) {
      setValidationError(t.client.validationIdError);
      return;
    }
    if (clientState.partnerPin.trim().length < 4) {
      setValidationError(t.client.validationPinError);
      return;
    }
    setValidationError(null);
    onClearError();
    onConnect();
  };

  const activeErrorMessage =
    validationError ?? (clientState.errorCode ? t.errors[clientState.errorCode] : null);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="mb-6">
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] text-balance">
            {t.client.title}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
            {t.client.subtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label
              htmlFor="partner-id-input"
              className="block text-sm font-semibold text-[#0F172A] mb-2"
            >
              {t.client.partnerIdLabel}
            </label>
            <input
              id="partner-id-input"
              type="text"
              inputMode="numeric"
              dir="ltr"
              disabled={clientState.isConnecting}
              value={formatSessionId(clientState.partnerId)}
              onChange={(e) => handlePartnerIdInput(e.target.value)}
              placeholder={t.client.partnerIdPlaceholder}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#EFF6FF]/60 border border-[#BFDBFE] text-xl font-mono-tabular font-semibold tracking-wider text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="partner-pin-input"
              className="block text-sm font-semibold text-[#0F172A] mb-2"
            >
              {t.client.partnerPinLabel}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="partner-pin-input"
                type={showPin ? 'text' : 'password'}
                dir="ltr"
                disabled={clientState.isConnecting}
                value={clientState.partnerPin}
                onChange={(e) => handlePartnerPinInput(e.target.value)}
                placeholder={t.client.partnerPinPlaceholder}
                maxLength={6}
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 border border-slate-300 text-lg font-mono-tabular font-semibold tracking-widest text-[#0F172A] placeholder:text-sm placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 disabled:opacity-60"
              />

              <button
                type="button"
                disabled={clientState.isConnecting}
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? t.host.hidePin : t.host.showPin}
                title={showPin ? t.host.hidePin : t.host.showPin}
                className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-60 shrink-0 cursor-pointer"
              >
                {showPin ? (
                  <EyeOff className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Eye className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {activeErrorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed">{activeErrorMessage}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={clientState.isConnecting}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-base inline-flex items-center justify-center gap-2 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2563EB] disabled:opacity-75 cursor-pointer"
            >
              {clientState.isConnecting ? (
                <>
                  <Loader2 className="w-5 h-5 shrink-0 animate-spin" aria-hidden="true" />
                  <span>{t.client.connectingButton}</span>
                </>
              ) : (
                <>
                  <span>{t.client.connectButton}</span>
                  <ArrowRight
                    className={`w-5 h-5 shrink-0 ${language === 'ar' ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      <aside className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
        <h2 className="text-base font-semibold text-[#0F172A] mb-3">
          {t.client.guideTitle}
        </h2>
        <ol className="divide-y divide-slate-100">
          {t.client.guideSteps.map((step, idx) => (
            <li
              key={idx}
              className="py-3 first:pt-1 last:pb-1 flex items-start gap-3 text-sm text-slate-600 leading-relaxed"
            >
              <span className="font-mono-tabular text-xs font-bold text-[#2563EB] mt-0.5 shrink-0">
                0{idx + 1}.
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
