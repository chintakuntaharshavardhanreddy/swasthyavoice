import { useCallback, useEffect, useState } from 'react';
import { ConsentScreen } from './components/ConsentScreen.tsx';
import { DashboardScreen } from './components/DashboardScreen.tsx';
import { HistoryScreen } from './components/HistoryScreen.tsx';
import { LiveConsultationRoom } from './components/LiveConsultationRoom.tsx';
import { SettingsScreen } from './components/SettingsScreen.tsx';
import { SetupScreen } from './components/SetupScreen.tsx';
import { SidebarLayout } from './components/SidebarLayout.tsx';
import { SummaryScreen } from './components/SummaryScreen.tsx';
import { fetchServerHealth } from './services/aiService.ts';
import {
  createDefaultSetupDraft,
  generateReferenceCode,
  loadSessions,
  loadSettings,
  loadSetupDraft,
  resetAllLocalData,
  saveSessions,
  saveSettings,
  saveSetupDraft,
  type ConsultationSetupDraft,
} from './services/storage.ts';
import type {
  AppScreen,
  AppSettings,
  ConsentRecord,
  ConsultationMessage,
  ConsultationMode,
  ConsultationSession,
  ConsultationSummary,
  LanguageCode,
  ProcessingMode,
  ServerHealthStatus,
} from './types/consultation.ts';

const INITIAL_HEALTH: ServerHealthStatus = {
  reachable: true,
  geminiConfigured: false,
  cloudProviderName: 'Google Gemini (Server-Side Cloud)',
  models: {
    transcription: 'gemini-3.5-transcribe',
    translation: 'gemini-4-hydrogen',
    tts: 'gemini-3.8-flash-lite-tts',
    summary: 'gemini-4-hydrogen',
  },
  offlineProviders: {
    sttInstalled: false,
    translationInstalled: false,
    ttsInstalled: false,
    note: 'Local offline speech and translation models are not installed.',
  },
};

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('dashboard');
  const [sessions, setSessions] = useState<ConsultationSession[]>(() => loadSessions());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    () => loadSessions()[0]?.id ?? null,
  );
  const [historyFocusId, setHistoryFocusId] = useState<string | null>(null);
  const [setupDraft, setSetupDraft] = useState<ConsultationSetupDraft>(() =>
    loadSetupDraft(loadSettings()),
  );

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus>(INITIAL_HEALTH);

  const updateSetupDraft = useCallback(
    (updater: Partial<ConsultationSetupDraft> | ((prev: ConsultationSetupDraft) => ConsultationSetupDraft)) => {
      setSetupDraft((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        saveSetupDraft(next);
        return next;
      });
    },
    [],
  );

  const refreshHealth = useCallback(async () => {
    const status = await fetchServerHealth();
    setServerHealth(status);
    // If no Gemini key is configured and user hasn't explicitly chosen offline-local,
    // default smoothly to Demo Mode so everything works immediately without errors.
    setSettings((prev) => {
      if (!status.geminiConfigured && prev.preferredProcessingMode === 'cloud') {
        const next = { ...prev, preferredProcessingMode: 'demo' as ProcessingMode };
        saveSettings(next);
        return next;
      }
      return prev;
    });
    setSetupDraft((prev) => {
      if (!status.geminiConfigured && prev.processingMode === 'cloud') {
        const next = { ...prev, processingMode: 'demo' as ProcessingMode };
        saveSetupDraft(next);
        return next;
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      refreshHealth();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshHealth]);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null;

  const updateSessionsState = useCallback(
    (updater: (prev: ConsultationSession[]) => ConsultationSession[]) => {
      setSessions((prev) => {
        const next = updater(prev);
        saveSessions(next);
        return next;
      });
    },
    [],
  );

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const resolveRecommendedProcessingMode = useCallback((): ProcessingMode => {
    if (!isOnline) return 'offline-local';
    if (settings.preferredProcessingMode === 'cloud' && !serverHealth.geminiConfigured) {
      return 'demo';
    }
    return settings.preferredProcessingMode;
  }, [isOnline, settings.preferredProcessingMode, serverHealth.geminiConfigured]);

  const handleStartConsultationWithMode = (
    mode: ConsultationMode,
    patientLang?: LanguageCode,
    doctorLang?: LanguageCode,
  ) => {
    updateSetupDraft((prev) => ({
      ...prev,
      mode,
      patientLanguage: patientLang ?? prev.patientLanguage ?? settings.defaultPatientLanguage,
      doctorLanguage: doctorLang ?? prev.doctorLanguage ?? settings.defaultDoctorLanguage,
      processingMode: resolveRecommendedProcessingMode(),
      editingSessionId: null,
    }));
    setScreen('setup');
  };

  const handleResetSetupDefaults = () => {
    const defaults = createDefaultSetupDraft(settings, {
      mode: 'online',
      patientLanguage: 'te',
      doctorLanguage: 'en',
      processingMode: resolveRecommendedProcessingMode(),
      editingSessionId: setupDraft.editingSessionId,
    });
    updateSetupDraft(defaults);
  };

  const handleCreateDraftSession = (config: {
    title: string;
    mode: ConsultationMode;
    patientLanguage: LanguageCode;
    doctorLanguage: LanguageCode;
    processingMode: ProcessingMode;
  }) => {
    const now = new Date().toISOString();

    // If returning from Consent to edit a pending unconsented session, update it in place
    const existingPending = setupDraft.editingSessionId
      ? sessions.find((s) => s.id === setupDraft.editingSessionId && !s.consent)
      : null;

    if (existingPending) {
      updateSessionsState((prev) =>
        prev.map((s) =>
          s.id === existingPending.id
            ? {
                ...s,
                title: config.title,
                mode: config.mode,
                patientLanguage: config.patientLanguage,
                doctorLanguage: config.doctorLanguage,
                processingMode: config.processingMode,
                updatedAt: now,
              }
            : s,
        ),
      );
      setActiveSessionId(existingPending.id);
      updateSetupDraft({
        ...config,
        editingSessionId: existingPending.id,
      });
      setScreen('consent');
      return;
    }

    const newSession: ConsultationSession = {
      id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      referenceCode: generateReferenceCode(),
      title: config.title,
      mode: config.mode,
      patientLanguage: config.patientLanguage,
      doctorLanguage: config.doctorLanguage,
      processingMode: config.processingMode,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      consent: null,
      messages: [],
      summary: null,
    };

    updateSessionsState((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    updateSetupDraft({
      ...config,
      editingSessionId: newSession.id,
    });
    setScreen('consent');
  };

  const handleConfirmConsent = (record: ConsentRecord) => {
    if (!activeSession) return;
    updateSessionsState((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, consent: record, updatedAt: new Date().toISOString() }
          : s,
      ),
    );
    // Clear pending edit link now that consent is finalized; keep clean defaults ready for next consultation
    updateSetupDraft(
      createDefaultSetupDraft(settings, {
        processingMode: resolveRecommendedProcessingMode(),
      }),
    );
    setScreen('room');
  };

  const handleBackFromConsentToSetup = () => {
    if (activeSession) {
      updateSetupDraft({
        mode: activeSession.mode,
        patientLanguage: activeSession.patientLanguage,
        doctorLanguage: activeSession.doctorLanguage,
        title: activeSession.title,
        processingMode: activeSession.processingMode,
        editingSessionId: activeSession.consent ? null : activeSession.id,
      });
    }
    setScreen('setup');
  };

  const handleAddMessage = (message: ConsultationMessage) => {
    if (!activeSession) return;
    updateSessionsState((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              messages: [...s.messages, message],
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    );
  };

  const handleUpdateMessage = (
    messageId: string,
    patch: Partial<ConsultationMessage>,
  ) => {
    if (!activeSession) return;
    updateSessionsState((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              messages: s.messages.map((m) =>
                m.id === messageId ? { ...m, ...patch } : m,
              ),
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    );
  };

  const handleUpdateActiveSession = (patch: Partial<ConsultationSession>) => {
    if (!activeSession) return;
    updateSessionsState((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, ...patch, updatedAt: new Date().toISOString() }
          : s,
      ),
    );
  };

  const handleSaveSummary = (
    summary: ConsultationSummary,
    markApproved = false,
  ) => {
    if (!activeSession) return;
    updateSessionsState((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              summary,
              status: markApproved ? 'approved' : 'completed',
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    );
  };

  const handleOpenSessionRoom = (sessionId: string) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;
    setActiveSessionId(sessionId);
    setScreen(target.consent ? 'room' : 'consent');
  };

  const handleOpenSessionHistory = (sessionId: string) => {
    setHistoryFocusId(sessionId);
    setScreen('history');
  };

  const handleOpenSessionSummary = (sessionId: string) => {
    setActiveSessionId(sessionId);
    setScreen('summary');
  };

  const handleResetDemoData = () => {
    const fresh = resetAllLocalData();
    setSessions(fresh);
    setActiveSessionId(fresh[0]?.id ?? null);
  };

  return (
    <SidebarLayout
      activeScreen={screen}
      onNavigate={(nextScreen) => {
        if (nextScreen === 'setup') {
          // Preserve existing in-progress setup draft when navigating to Setup via sidebar
          setScreen('setup');
          return;
        }
        setScreen(nextScreen);
      }}
      onStartNewConsultation={() => {
        // Preserve in-progress selections when already configuring; open Setup cleanly
        setScreen('setup');
      }}
      activeSession={activeSession}
      isOnline={isOnline}
      serverHealth={serverHealth}
      onRetryConnection={refreshHealth}
    >
      {screen === 'dashboard' && (
        <DashboardScreen
          sessions={sessions}
          settings={settings}
          serverHealth={serverHealth}
          onStartConsultationWithMode={handleStartConsultationWithMode}
          onOpenSessionRoom={handleOpenSessionRoom}
          onOpenSessionHistory={handleOpenSessionHistory}
          onOpenSessionSummary={handleOpenSessionSummary}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {screen === 'setup' && (
        <SetupScreen
          draft={setupDraft}
          serverHealth={serverHealth}
          isOnline={isOnline}
          onDraftChange={updateSetupDraft}
          onResetDefaults={handleResetSetupDefaults}
          onCreateDraftSession={handleCreateDraftSession}
          onCancel={() => setScreen('dashboard')}
        />
      )}

      {screen === 'consent' && activeSession && (
        <ConsentScreen
          session={activeSession}
          onConfirmConsent={handleConfirmConsent}
          onBackToSetup={handleBackFromConsentToSetup}
        />
      )}

      {screen === 'room' && activeSession && (
        <LiveConsultationRoom
          key={activeSession.id}
          session={activeSession}
          settings={settings}
          serverHealth={serverHealth}
          isOnline={isOnline}
          onAddMessage={handleAddMessage}
          onUpdateMessage={handleUpdateMessage}
          onUpdateSession={handleUpdateActiveSession}
          onGoToSummary={() => setScreen('summary')}
        />
      )}

      {screen === 'history' && (
        <HistoryScreen
          sessions={sessions}
          initialSelectedSessionId={historyFocusId}
          settings={settings}
          isOnline={isOnline}
          onResumeSession={handleOpenSessionRoom}
          onOpenSummary={handleOpenSessionSummary}
        />
      )}

      {screen === 'summary' && activeSession && (
        <SummaryScreen
          key={`${activeSession.id}-${activeSession.summary?.generatedAt ?? 'none'}`}
          session={activeSession}
          settings={settings}
          isOnline={isOnline}
          onSaveSummary={handleSaveSummary}
          onSwitchToDemoAndGenerate={() => {
            handleUpdateActiveSession({ processingMode: 'demo' });
          }}
          onBackToRoom={() => setScreen(activeSession.consent ? 'room' : 'consent')}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          settings={settings}
          serverHealth={serverHealth}
          sessionCount={sessions.length}
          onUpdateSettings={handleUpdateSettings}
          onRefreshServerHealth={refreshHealth}
          onResetDemoData={handleResetDemoData}
        />
      )}
    </SidebarLayout>
  );
}
