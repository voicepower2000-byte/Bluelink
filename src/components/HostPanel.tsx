import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Info,
  Loader2,
  MonitorUp,
  PlugZap,
  RefreshCw,
  Square,
  Terminal,
  Wifi,
} from 'lucide-react';
import type { HostState, Language } from '../types';
import { translations } from '../i18n/translations';
import {
  BRIDGE_INSTALL_COMMAND,
  buildBridgePythonScript,
} from '../utils/bridgeScript';

interface HostPanelProps {
  language: Language;
  hostState: HostState;
  localStream: MediaStream | null;
  onPinChange: (nextPin: string) => void;
  onRegeneratePin: () => void;
  onToggleHosting: () => void;
  onReconnectBridge: () => void;
}

export function formatSessionId(rawId: string): string {
  const digits = rawId.replace(/\D/g, '').slice(0, 9);
  return digits.replace(/(\d{3})(?=\d)/g, '$1 ').trim();
}

export function HostPanel({
  language,
  hostState,
  localStream,
  onPinChange,
  onRegeneratePin,
  onToggleHosting,
  onReconnectBridge,
}: HostPanelProps) {
  const t = translations[language];
  const [copiedId, setCopiedId] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [showPin, setShowPin] = useState(true);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const videoEl = previewVideoRef.current;
    if (!videoEl) return;

    if (localStream) {
      videoEl.srcObject = localStream;
      videoEl.play().catch(() => {});
    } else {
      videoEl.srcObject = null;
    }
  }, [localStream]);

  const formattedId = formatSessionId(hostState.sessionId);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(hostState.sessionId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    }
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(BRIDGE_INSTALL_COMMAND);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    }
  };

  const handleDownloadBridgeScript = () => {
    const scriptContent = buildBridgePythonScript();
    const blob = new Blob([scriptContent], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bluelink_bridge.py';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePinInput = (value: string) => {
    const sanitized = value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
    onPinChange(sanitized);
  };

  const errorMessage = hostState.errorCode ? t.errors[hostState.errorCode] : null;
  const isBridgeConnected = hostState.bridgeStatus === 'connected';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="mb-6">
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] text-balance">
            {t.host.title}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
            {t.host.subtitle}
          </p>
        </div>

        <div className="space-y-5">
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-sm font-semibold text-[#1E3A8A]">
                {t.host.sessionIdLabel}
              </label>
              <span className="text-xs text-slate-600">{t.host.sessionIdHint}</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                dir="ltr"
                className="font-mono-tabular text-2xl sm:text-3xl font-bold tracking-wider text-[#0F172A] select-all"
              >
                {formattedId}
              </div>

              <button
                type="button"
                onClick={handleCopyId}
                className="min-h-[44px] px-4 py-2 inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-slate-50 border border-[#BFDBFE] text-sm font-semibold text-[#1E3A8A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedId ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span className="text-emerald-700">{t.host.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                    <span>{t.host.copyId}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label
                htmlFor="host-pin-input"
                className="text-sm font-semibold text-[#0F172A]"
              >
                {t.host.pinLabel}
              </label>
              <span className="text-xs text-slate-500">{t.host.pinHint}</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="host-pin-input"
                type={showPin ? 'text' : 'password'}
                dir="ltr"
                value={hostState.pin}
                onChange={(e) => handlePinInput(e.target.value)}
                placeholder={t.host.pinPlaceholder}
                maxLength={6}
                aria-label={t.host.pinLabel}
                className="w-full min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 text-lg font-mono-tabular font-semibold tracking-widest text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
              />

              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? t.host.hidePin : t.host.showPin}
                title={showPin ? t.host.hidePin : t.host.showPin}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] shrink-0 cursor-pointer"
              >
                {showPin ? (
                  <EyeOff className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Eye className="w-5 h-5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onRegeneratePin}
                aria-label={t.host.regeneratePin}
                title={t.host.regeneratePin}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-[#2563EB] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl bg-red-50 border border-red-200 p-4 text-sm font-medium text-red-700"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={onToggleHosting}
              disabled={hostState.isStarting}
              className={`w-full min-h-[48px] px-6 py-3 rounded-xl font-semibold text-base inline-flex items-center justify-center gap-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2563EB] disabled:opacity-70 cursor-pointer ${
                hostState.isHosting
                  ? 'bg-[#0F172A] hover:bg-[#1E293B] text-white'
                  : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm'
              }`}
            >
              {hostState.isStarting ? (
                <>
                  <Loader2 className="w-5 h-5 shrink-0 animate-spin" aria-hidden="true" />
                  <span>{t.host.startingHosting}</span>
                </>
              ) : hostState.isHosting ? (
                <>
                  <Square className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{t.host.stopHosting}</span>
                </>
              ) : (
                <>
                  <MonitorUp className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{t.host.startHosting}</span>
                </>
              )}
            </button>

            {hostState.isHosting && (
              <div className="mt-4 space-y-4">
                <div
                  className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
                    hostState.hasConnectedClient
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                  }`}
                >
                  {hostState.hasConnectedClient ? (
                    <Wifi className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Info className="w-5 h-5 shrink-0 mt-0.5 text-[#2563EB]" aria-hidden="true" />
                  )}
                  <p className="leading-relaxed">
                    {hostState.hasConnectedClient
                      ? t.host.hostingConnectedNotice
                      : t.host.hostingWaitingNotice}
                  </p>
                </div>

                {localStream && (
                  <div className="rounded-xl border border-slate-200 bg-[#0F172A] overflow-hidden">
                    <div className="px-4 py-2 border-b border-slate-800 text-xs font-medium text-slate-300">
                      {t.host.localPreviewLabel}
                    </div>
                    <div className="aspect-video bg-black">
                      <video
                        ref={previewVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <aside className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                isBridgeConnected
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-[#EFF6FF] border-[#BFDBFE]'
              }`}
            >
              <PlugZap
                className={`w-5 h-5 ${
                  isBridgeConnected ? 'text-emerald-600' : 'text-[#2563EB]'
                }`}
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {t.host.bridgeLabel}
                </h2>
                <span
                  className={`text-xs font-semibold ${
                    isBridgeConnected ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  {isBridgeConnected
                    ? t.host.bridgeConnected
                    : t.host.bridgeDisconnected}
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t.host.bridgeHint}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-slate-700 font-medium">
                <span>{t.host.receivedControlsLabel}:</span>
                <span className="font-mono-tabular font-bold text-[#1E3A8A]">
                  {hostState.receivedControlCount}
                </span>
              </div>
              {hostState.lastControlType && (
                <div className="flex items-center gap-1.5 text-slate-500">
                  <span>{t.host.lastControlLabel}:</span>
                  <span dir="ltr" className="font-mono-tabular font-semibold text-[#2563EB]">
                    {hostState.lastControlType}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleDownloadBridgeScript}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-xs sm:text-sm font-semibold text-[#1E3A8A] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span className="truncate">{t.host.bridgeDownloadScript}</span>
              </button>

              <button
                type="button"
                onClick={onReconnectBridge}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs sm:text-sm font-semibold text-[#0F172A] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span>{t.host.bridgeReconnect}</span>
              </button>
            </div>

            <div className="rounded-xl bg-[#0F172A] p-3 text-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <Terminal className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  <span>{t.host.bridgeCommandLabel}</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyCommand}
                  className="min-h-[28px] px-2 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-sky-300 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {copiedCmd ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-300">{t.host.bridgeCommandCopied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>{t.host.bridgeCommandCopy}</span>
                    </>
                  )}
                </button>
              </div>
              <pre
                dir="ltr"
                className="text-xs font-mono-tabular text-sky-200 overflow-x-auto whitespace-nowrap"
              >
                {BRIDGE_INSTALL_COMMAND}
              </pre>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
          <h2 className="text-base font-semibold text-[#0F172A] mb-3">
            {t.host.checklistTitle}
          </h2>
          <ol className="divide-y divide-slate-100">
            {t.host.checklistItems.map((item, idx) => (
              <li
                key={idx}
                className="py-3 first:pt-1 last:pb-1 flex items-start gap-3 text-sm text-slate-600 leading-relaxed"
              >
                <span className="font-mono-tabular text-xs font-bold text-[#2563EB] mt-0.5 shrink-0">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
