import {
  Clock,
  Download,
  Languages,
  MonitorSmartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { translations } from '../i18n/translations';
import type { ConnectionStatus, Language } from '../types';

interface HeaderProps {
  language: Language;
  onToggleLanguage: () => void;
  connectionStatus: ConnectionStatus;
}

export function Header({
  language,
  onToggleLanguage,
  connectionStatus,
}: HeaderProps) {
  const t = translations[language];
  const { isInstallable, isInstalled, installApp } = usePWAInstall();

  const statusConfig: Record<
    ConnectionStatus,
    { label: string; icon: typeof Wifi; colorClass: string }
  > = {
    disconnected: {
      label: t.header.status.disconnected,
      icon: WifiOff,
      colorClass: 'text-slate-300 bg-slate-800/80 border-slate-700',
    },
    waiting: {
      label: t.header.status.waiting,
      icon: Clock,
      colorClass: 'text-sky-200 bg-[#1E3A8A]/70 border-[#3B82F6]/50',
    },
    connected: {
      label: t.header.status.connected,
      icon: Wifi,
      colorClass: 'text-emerald-200 bg-emerald-950/70 border-emerald-500/40',
    },
  };

  const currentStatus = statusConfig[connectionStatus];
  const StatusIcon = currentStatus.icon;

  return (
    <header className="sticky top-0 z-30 bg-[#0F172A] text-white border-b border-[#1E3A8A]/60">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#2563EB] flex items-center justify-center shadow-sm">
            <MonitorSmartphone className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            {t.brand.name}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={() => void installApp()}
              aria-label={t.header.installAppLabel}
              title={t.header.installAppLabel}
              className="min-h-[44px] px-2.5 sm:px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-xs sm:text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.header.installApp}</span>
            </button>
          )}

          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 ${currentStatus.colorClass}`}
            aria-label={`${t.header.statusLabel}: ${currentStatus.label}`}
          >
            <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{currentStatus.label}</span>
          </div>

          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={t.header.languageSwitchLabel}
            title={t.header.languageSwitchLabel}
            className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E3A8A]/60 hover:bg-[#1E3A8A] border border-[#3B82F6]/40 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Languages className="w-4 h-4 shrink-0 text-sky-300" aria-hidden="true" />
            <span>{t.header.languageCode}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
