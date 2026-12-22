import { useEffect, useRef, useState } from 'react';
import { ChoiceModal } from './components/ChoiceModal';
import { DocumentModal } from './components/DocumentModal';
import { EndingOverlay } from './components/EndingOverlay';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import { ResidentGameEngine } from './game/ResidentGameEngine';
import type { GameSettings, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  chapter: 'ch1',
  chapterTitle: '第一章：歸來',
  zone: 'lobby',
  zoneLabel: '一樓大廳・管理室',
  objective: '查看一樓住戶名單與公告，或向管理員陳伯打招呼',
  promptLabel: null,
  promptEnabled: false,
  flashlightOn: true,
  battery: 1,
  anomalyStage: 0,
  subtitle: null,
  speaker: null,
  pointerLocked: false,
  docsCollected: [],
  keysCollected: [],
  hasAllKeyClues: false,
  ngPlusCycle: false,
  activeDoc: null,
  activeEnding: null,
  endingDocsCount: 0,
  endingTimeSeconds: 0,
  notification: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ResidentGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>({
    volume: 0.72,
    sensitivity: 1.0,
    brightness: 1.24,
    muted: false,
    audioVolumes: {
      ambient: 0.8,
      sfx: 0.85,
      footsteps: 0.85,
      electrical: 0.75,
    },
  });
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth <= 900
    );
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const engine = new ResidentGameEngine(container, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSettingsChange = (partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      engineRef.current?.updateSettings(next);
      return next;
    });
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090c0b]">
      {/* Isolated WebGL viewport mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {hud.phase === 'title' && (
        <TitleOverlay
          muted={settings.muted}
          onToggleMute={() => handleSettingsChange({ muted: !settings.muted })}
          onStart={() => engineRef.current?.startGame()}
        />
      )}

      {hud.phase === 'playing' && (
        <>
          <HudOverlay
            hud={hud}
            showTouchControls={showTouchControls}
            onOpenJournal={() => engineRef.current?.openJournal()}
          />
          {showTouchControls && (
            <MobileControls
              flashlightOn={hud.flashlightOn}
              canInteract={!!hud.promptLabel && hud.promptEnabled}
              interactLabel={hud.promptLabel}
              onMove={(x, y, sprint) => engineRef.current?.setTouchMove(x, y, sprint)}
              onInteract={() => engineRef.current?.triggerInteractAction()}
              onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
              onPause={() => engineRef.current?.pauseGame()}
            />
          )}
        </>
      )}

      {hud.phase === 'reading' && (
        <DocumentModal
          activeDoc={hud.activeDoc}
          collectedIds={hud.docsCollected}
          onSelect={(id) => engineRef.current?.selectDocument(id)}
          onPlayTape={(id) => engineRef.current?.playTapeDoc(id)}
          onStopTape={() => engineRef.current?.stopTapeVoice()}
          onClose={() => engineRef.current?.closeModal()}
        />
      )}

      {hud.phase === 'choice' && (
        <ChoiceModal
          hasAllKeyClues={hud.hasAllKeyClues}
          onChoose={(id) => engineRef.current?.chooseEnding(id)}
          onCancel={() => engineRef.current?.closeModal()}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          settings={settings}
          zoneLabel={hud.zoneLabel}
          docsCount={hud.docsCollected.length}
          keysCount={hud.keysCollected.length}
          showTouchControls={showTouchControls}
          onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
          onChangeSettings={handleSettingsChange}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => engineRef.current?.restartGame()}
          onExportGlb={() => engineRef.current?.exportSceneGlb()}
          onImportGlb={(file) => engineRef.current?.importCustomGlb(file)}
        />
      )}

      {hud.phase === 'ending' && hud.activeEnding && (
        <EndingOverlay
          ending={hud.activeEnding}
          docsCount={hud.endingDocsCount}
          timeSeconds={hud.endingTimeSeconds}
          onRestart={() => engineRef.current?.restartGame()}
        />
      )}
    </main>
  );
}
