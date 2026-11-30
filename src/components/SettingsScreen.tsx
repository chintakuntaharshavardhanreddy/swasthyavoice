import {
  CheckCircle2,
  Cloud,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../data/languages.ts';
import { getLocalOfflineProviderStatus } from '../services/aiService.ts';
import type {
  AppSettings,
  LanguageCode,
  ProcessingMode,
  ServerHealthStatus,
} from '../types/consultation.ts';

interface SettingsScreenProps {
  settings: AppSettings;
  serverHealth: ServerHealthStatus;
  sessionCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRefreshServerHealth: () => void;
  onResetDemoData: () => void;
}

export function SettingsScreen({
  settings,
  serverHealth,
  sessionCount,
  onUpdateSettings,
  onRefreshServerHealth,
  onResetDemoData,
}: SettingsScreenProps) {
  const [resetConfirmed, setResetConfirmed] = useState(false);
  const offlineStatus = getLocalOfflineProviderStatus();

  const handleReset = () => {
    onResetDemoData();
    setResetConfirmed(true);
    window.setTimeout(() => setResetConfirmed(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Settings & Language Preferences
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure default consultation languages, audio diagnostics, modular AI providers, and local prototype storage.
        </p>
      </div>

      {/* Default Languages & Clinician Identity */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900">
          Default Languages & Clinician Profile
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="settings-patient-lang"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Default Patient Language
            </label>
            <select
              id="settings-patient-lang"
              value={settings.defaultPatientLanguage}
              onChange={(e) =>
                onUpdateSettings({
                  defaultPatientLanguage: e.target.value as LanguageCode,
                })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-doctor-lang"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Default Doctor Language
            </label>
            <select
              id="settings-doctor-lang"
              value={settings.defaultDoctorLanguage}
              onChange={(e) =>
                onUpdateSettings({
                  defaultDoctorLanguage: e.target.value as LanguageCode,
                })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="settings-clinician-name"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Default Clinician Name (for Summary Approval)
          </label>
          <input
            id="settings-clinician-name"
            type="text"
            value={settings.clinicianName}
            onChange={(e) => onUpdateSettings({ clinicianName: e.target.value })}
            className="w-full sm:max-w-md rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
        </div>
      </section>

      {/* Audio, Playback & Clinical Verification */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 text-slate-900 font-semibold text-base">
          <Volume2 className="w-4 h-4 text-sky-700" />
          <h2>Audio Capture & Verification Controls</h2>
        </div>

        <div className="space-y-4">
          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Auto-play translated audio for patient
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatically play spoken Telugu (or selected patient language) when the doctor confirms a reply.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoPlayDoctorTranslation}
              onChange={(e) =>
                onUpdateSettings({ autoPlayDoctorTranslation: e.target.checked })
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
            />
          </label>

          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Show back-translation verification check
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Display a reverse translation into the speaker&apos;s original language before sending.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.showBackTranslation}
              onChange={(e) =>
                onUpdateSettings({ showBackTranslation: e.target.checked })
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
            <div>
              <div className="flex items-center justify-between text-sm mb-1.5">
                <label htmlFor="settings-rate" className="font-medium text-slate-700">
                  Speech Playback Speed
                </label>
                <span className="font-mono text-xs text-slate-600 tabular-nums">
                  {settings.speechRate.toFixed(2)}x
                </span>
              </div>
              <input
                id="settings-rate"
                type="range"
                min={0.75}
                max={1.25}
                step={0.05}
                value={settings.speechRate}
                onChange={(e) =>
                  onUpdateSettings({ speechRate: Number(e.target.value) })
                }
                className="w-full accent-sky-700"
              />
            </div>

            <div>
              <label
                htmlFor="settings-noise"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Background Noise Warning Sensitivity
              </label>
              <select
                id="settings-noise"
                value={settings.noiseWarningSensitivity}
                onChange={(e) =>
                  onUpdateSettings({
                    noiseWarningSensitivity: e.target.value as 'standard' | 'high',
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
              >
                <option value="standard">Standard Clinic Room</option>
                <option value="high">High Sensitivity (Busy Ward / Rural Camp)</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Modular AI & Offline Provider Architecture */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              AI & Offline Speech Provider Architecture
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cloud providers run strictly server-side. Local offline providers are honestly inspected without faking offline execution.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshServerHealth}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Status
          </button>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2">
            Default Processing Engine for New Consultations
          </p>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'cloud', label: 'Cloud Gemini (Server)' },
                { id: 'demo', label: 'Demo Mode (Sample Telugu-English)' },
                { id: 'offline-local', label: 'Offline Local Engine' },
              ] as Array<{ id: ProcessingMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ preferredProcessingMode: opt.id })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  settings.preferredProcessingMode === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden text-sm">
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white">
            <div className="flex items-start gap-3">
              <Cloud className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-slate-900">
                  {serverHealth.cloudProviderName}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Server routes: /api/ai/transcribe, /api/ai/translate, /api/ai/tts, /api/ai/summary
                </p>
              </div>
            </div>
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                serverHealth.geminiConfigured ? 'text-teal-700' : 'text-amber-700'
              }`}
            >
              {serverHealth.geminiConfigured
                ? 'Configured on Server'
                : 'API Key Not Configured'}
            </span>
          </div>

          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/50">
            <div className="flex items-start gap-3">
              <HardDrive className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-slate-900">
                  Local Offline Speech Recognition & Translation Models
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {offlineStatus.architectureNote}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-amber-700 whitespace-nowrap">
              Not Installed
            </span>
          </div>

          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white">
            <div className="flex items-start gap-3">
              <Volume2 className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-slate-900">
                  Browser Local Text-to-Speech Voices
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Used for playback in Demo Mode, Offline Mode, or when Cloud TTS is unavailable.
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
              {offlineStatus.ttsBrowserSupported
                ? offlineStatus.teluguBrowserVoiceInstalled
                  ? 'Telugu Voice Available'
                  : 'Browser TTS Ready (OS Telugu Pack Optional)'
                : 'Not Supported'}
            </span>
          </div>
        </div>
      </section>

      {/* Local Prototype Storage */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Local Prototype Storage
          </h2>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {sessionCount} consultation record(s) stored in browser localStorage for offline continuity.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
        >
          {resetConfirmed ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
              Demo Data Restored
            </>
          ) : (
            <>
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Sample Demo Consultations
            </>
          )}
        </button>
      </section>
    </div>
  );
}
