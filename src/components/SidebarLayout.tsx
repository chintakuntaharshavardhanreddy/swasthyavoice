import {
  ClipboardCheck,
  Clock,
  LayoutDashboard,
  Menu,
  Mic,
  Plus,
  RefreshCw,
  Settings,
  WifiOff,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type {
  AppScreen,
  ConsultationSession,
  ServerHealthStatus,
} from '../types/consultation.ts';
import { BrandMark } from './BrandMark.tsx';

interface SidebarLayoutProps {
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onStartNewConsultation: () => void;
  activeSession: ConsultationSession | null;
  isOnline: boolean;
  serverHealth: ServerHealthStatus;
  onRetryConnection: () => void;
  children: ReactNode;
}

const SCREEN_TITLES: Record<AppScreen, string> = {
  dashboard: 'Dashboard',
  setup: 'Consultation Setup',
  consent: 'Patient Consent',
  room: 'Live Consultation Room',
  history: 'Conversation History',
  summary: 'Consultation Summary',
  settings: 'Settings & Preferences',
};

export function SidebarLayout({
  activeScreen,
  onNavigate,
  onStartNewConsultation,
  activeSession,
  isOnline,
  serverHealth,
  onRetryConnection,
  children,
}: SidebarLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: AppScreen;
    label: string;
    icon: typeof LayoutDashboard;
    disabled?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'setup', label: 'New Consultation', icon: Plus },
    {
      id: 'room',
      label: 'Live Room',
      icon: Mic,
      disabled: !activeSession || !activeSession.consent,
    },
    { id: 'history', label: 'Conversation History', icon: Clock },
    {
      id: 'summary',
      label: 'Clinical Summary',
      icon: ClipboardCheck,
      disabled: !activeSession,
    },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleSelectNav = (id: AppScreen) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200">
          <BrandMark size={30} />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            SwasthyaVoice
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-50 text-sky-800'
                    : item.disabled
                      ? 'text-slate-300 cursor-not-allowed'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1.5">
          <p className="font-medium text-slate-700">Clinical Communication Aid</p>
          <p className="leading-relaxed">
            Translation & documentation support only. Never used for diagnosis or automated prescriptions.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 shadow-xl z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <BrandMark size={28} />
                <span className="text-base font-bold tracking-tight text-slate-900">
                  SwasthyaVoice
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.disabled}
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-sky-50 text-sky-800'
                        : item.disabled
                          ? 'text-slate-300 cursor-not-allowed'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap hidden sm:inline"
              >
                SwasthyaVoice
              </button>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {SCREEN_TITLES[activeScreen]}
              </span>
              {activeSession && (activeScreen === 'room' || activeScreen === 'summary' || activeScreen === 'consent') && (
                <>
                  <span className="text-slate-300 hidden md:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="text-slate-500 font-mono text-xs tabular-nums hidden md:inline whitespace-nowrap">
                    {activeSession.referenceCode}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeScreen === 'room' && activeSession ? (
              <button
                type="button"
                onClick={() => onNavigate('summary')}
                className="px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Review Summary
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartNewConsultation}
                className="px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Start Consultation
              </button>
            )}
          </div>
        </header>

        {/* Honest Connectivity Recovery Banner (shown ONLY when truly offline or server unreachable) */}
        {(!isOnline || !serverHealth.reachable) && (
          <div
            role="status"
            className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900"
          >
            <div className="flex items-center gap-2.5">
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                {!isOnline
                  ? 'You are currently offline. Local offline speech and translation models are not installed; drafts and unsent messages are saved locally until connectivity returns.'
                  : 'Server connection interrupted. Demo Mode and locally saved consultations remain accessible.'}
              </span>
            </div>
            <button
              type="button"
              onClick={onRetryConnection}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-md hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Check Connection
            </button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
