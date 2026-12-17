import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CareerModal } from './components/CareerModal';
import { GameBoardView } from './components/GameBoardView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/soundEngine';
import { loadCareerStats, recordMatchOutcome, saveCareerStats } from './game/storage';
import { applyThemeCssVars, resolvePalacioTheme } from './game/themes';
import type { CareerStats, MatchSetup, ThemeSettings } from './game/types';

export default function App() {
  const [stats, setStats] = useState<CareerStats>(() => loadCareerStats());
  const [activeSetup, setActiveSetup] = useState<MatchSetup | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [careerOpen, setCareerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const resolvedTheme = useMemo(() => resolvePalacioTheme(stats.theme), [stats.theme]);

  useEffect(() => {
    soundEngine.setMuted(stats.muted);
  }, [stats.muted]);

  useEffect(() => {
    applyThemeCssVars(resolvedTheme);
  }, [resolvedTheme]);

  const handleToggleMute = useCallback(() => {
    setStats((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveCareerStats(next);
      return next;
    });
  }, []);

  const handleToggleLang = useCallback(() => {
    setStats((prev) => {
      const nextLang: 'es' | 'en' = prev.language === 'es' ? 'en' : 'es';
      const next = { ...prev, language: nextLang };
      saveCareerStats(next);
      return next;
    });
  }, []);

  const handleUpdateTheme = useCallback((nextTheme: ThemeSettings) => {
    setStats((prev) => {
      const next = { ...prev, theme: nextTheme };
      saveCareerStats(next);
      return next;
    });
  }, []);

  const handleStartMatch = useCallback((setup: MatchSetup) => {
    setStats((prev) => {
      const next = {
        ...prev,
        preferredDifficulty: setup.difficulty,
        preferredCorruptPolice: Boolean(setup.corruptPoliceEnabled),
      };
      saveCareerStats(next);
      return next;
    });
    setActiveSetup(setup);
  }, []);

  const handleCorruptPoliceChange = useCallback((enabled: boolean) => {
    setActiveSetup((prev) => (prev ? { ...prev, corruptPoliceEnabled: enabled } : prev));
    setStats((prev) => {
      const next = { ...prev, preferredCorruptPolice: enabled };
      saveCareerStats(next);
      return next;
    });
  }, []);

  const handleRecordResult = useCallback(
    (result: {
      humanWon: boolean;
      mode: MatchSetup['mode'];
      humanCaptures: number;
      humanEscapes: number;
      turns: number;
    }) => {
      setStats((prev) => recordMatchOutcome(prev, result));
    },
    []
  );

  return (
    <main className="h-[100dvh] w-full overflow-hidden" style={{ backgroundColor: resolvedTheme.bg }}>
      {activeSetup ? (
        <GameBoardView
          setup={activeSetup}
          lang={stats.language}
          muted={stats.muted}
          theme={resolvedTheme}
          onToggleMute={handleToggleMute}
          onOpenRules={() => setRulesOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onExitToTitle={() => setActiveSetup(null)}
          onCorruptPoliceChange={handleCorruptPoliceChange}
          onRecordResult={handleRecordResult}
        />
      ) : (
        <TitleScreen
          stats={stats}
          lang={stats.language}
          muted={stats.muted}
          theme={resolvedTheme}
          onToggleLang={handleToggleLang}
          onToggleMute={handleToggleMute}
          onOpenRules={() => setRulesOpen(true)}
          onOpenCareer={() => setCareerOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onStartMatch={handleStartMatch}
        />
      )}

      <RulesModal open={rulesOpen} lang={stats.language} onClose={() => setRulesOpen(false)} />
      <CareerModal
        open={careerOpen}
        stats={stats}
        lang={stats.language}
        onClose={() => setCareerOpen(false)}
      />
      <SettingsModal
        open={settingsOpen}
        lang={stats.language}
        muted={stats.muted}
        themeSettings={stats.theme}
        onUpdateTheme={handleUpdateTheme}
        onToggleLang={handleToggleLang}
        onToggleMute={handleToggleMute}
        onClose={() => setSettingsOpen(false)}
      />
      <OfflineIndicator lang={stats.language} />
    </main>
  );
}
