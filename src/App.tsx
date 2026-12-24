/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PauseModal, ResultModal } from './components/ResultModal';
import { TitleOverlay } from './components/TitleOverlay';
import { BurgerGameEngine } from './game/engine';
import type { CustomerId, HudSnapshot } from './game/types';

const INITIAL_SNAP: HudSnapshot = {
  phase: 'title',
  level: 1,
  customer: 'ayah',
  score: 0,
  bestScore: 0,
  layerCount: 0,
  chiliCount: 0,
  grossCount: 0,
  heightCm: 0,
  progress: 0,
  muted: false,
  hasSwiped: false,
  result: null,
  lastCallout: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BurgerGameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot>(INITIAL_SNAP);
  const [customerChoice, setCustomerChoice] = useState<CustomerId | 'auto'>('auto');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new BurgerGameEngine(container, (next) => {
      setSnap(next);
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame(1);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Mirror game phase onto document.body.dataset.state for shell consistency & testability
  useEffect(() => {
    const bodyState =
      snap.phase === 'result' ? 'gameover' : snap.phase === 'serving' ? 'playing' : snap.phase;
    document.body.dataset.state = bodyState;
  }, [snap.phase]);

  // Global keyboard shortcuts: Enter/Space on title/result, Esc/P pause, M mute, R restart
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'KeyM') {
        engine.toggleMute();
        return;
      }
      if (e.code === 'KeyR' && (snap.phase === 'playing' || snap.phase === 'paused')) {
        engine.restartLevel();
        return;
      }
      if (
        (e.code === 'Escape' || e.code === 'KeyP') &&
        (snap.phase === 'playing' || snap.phase === 'paused')
      ) {
        e.preventDefault();
        engine.togglePause();
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        if (snap.phase === 'title') {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur?.();
          engine.startGame();
        } else if (snap.phase === 'result') {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur?.();
          engine.nextLevel();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap.phase]);

  const handleSelectCustomer = (choice: CustomerId | 'auto') => {
    setCustomerChoice(choice);
    engineRef.current?.setPreferredCustomer(choice);
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#C9E8FF]">
      {/* Isolated WebGL mount container: React HUD updates never tear down the 3D scene */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {snap.phase === 'title' && (
        <TitleOverlay
          customerChoice={customerChoice}
          bestScore={snap.bestScore}
          onSelectCustomer={handleSelectCustomer}
          onStart={() => engineRef.current?.startGame()}
        />
      )}

      {(snap.phase === 'playing' || snap.phase === 'serving') && (
        <GameHud
          snap={snap}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartLevel()}
        />
      )}

      {snap.phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartLevel()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {snap.phase === 'result' && (
        <ResultModal
          snap={snap}
          onNext={() => engineRef.current?.nextLevel()}
          onRestart={() => engineRef.current?.restartLevel()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}
