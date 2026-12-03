/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import {
  SolarSystemCanvas,
  type HoverScreenInfo,
} from './components/SolarSystemCanvas';
import { HoverTooltip } from './components/HoverTooltip';
import { PlanetDetailPanel } from './components/PlanetDetailPanel';
import { BottomDock } from './components/BottomDock';
import { CvModal } from './components/CvModal';
import {
  HERO_DATA,
  type CelestialId,
  type ProjectItem,
} from './data/portfolioData';
import {
  playAsteroidCatch,
  playAsteroidImpact,
  playCelestialChime,
  playSoundToggleConfirm,
} from './three/soundEffects';

const SPEED_OPTIONS = [0.5, 1, 2];

export default function App() {
  const [selectedId, setSelectedId] = useState<CelestialId | null>(null);
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<
    'all' | ProjectItem['id']
  >('all');
  const [hoverInfo, setHoverInfo] = useState<HoverScreenInfo | null>(null);
  const [isOrbiting, setIsOrbiting] = useState(true);
  const [speedIndex, setSpeedIndex] = useState(1);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [cvModalOpen, setCvModalOpen] = useState(false);
  const [prefillMessage, setPrefillMessage] = useState('');

  const handleSelectBody = useCallback(
    (id: CelestialId, projectId?: ProjectItem['id']) => {
      setSelectedId(id);
      if (id === 'projects') {
        setSelectedProjectFilter(projectId ?? 'all');
      }
      playCelestialChime(id, soundEnabled);
    },
    [soundEnabled]
  );

  const handleResetView = useCallback(() => {
    setSelectedId(null);
    setSelectedProjectFilter('all');
    setResetSignal((n) => n + 1);
  }, []);

  const handleRequestWalkthrough = useCallback(
    (projectTitle: string) => {
      setPrefillMessage(
        `Hi Kartikey, I would like to request a technical walkthrough of ${projectTitle}.`
      );
      setSelectedId('contact');
      playCelestialChime('contact', soundEnabled);
    },
    [soundEnabled]
  );

  const handleClearPrefill = useCallback(() => {
    setPrefillMessage('');
  }, []);

  const handleCycleSpeed = useCallback(() => {
    setSpeedIndex((prev) => (prev + 1) % SPEED_OPTIONS.length);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cvModalOpen) {
          setCvModalOpen(false);
        } else if (selectedId !== null) {
          handleResetView();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (!isTyping && (e.key === 'h' || e.key === 'H')) {
        setDockCollapsed((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cvModalOpen, selectedId, handleResetView]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-surface text-on-surface">
      {/* Full-Viewport Interactive 3D Solar System */}
      <SolarSystemCanvas
        selectedId={selectedId}
        hoveredId={hoverInfo?.id ?? null}
        isOrbiting={isOrbiting}
        orbitSpeed={SPEED_OPTIONS[speedIndex]}
        resetSignal={resetSignal}
        onSelectBody={handleSelectBody}
        onHoverChange={setHoverInfo}
        onAsteroidCatch={() => playAsteroidCatch(soundEnabled)}
        onAsteroidImpact={(id) =>
          playAsteroidImpact(soundEnabled, id === 'about')
        }
      />

      {/* Top Bar */}
      <Navbar
        selectedId={selectedId}
        onSelectBody={handleSelectBody}
        onResetView={handleResetView}
        onOpenCv={() => setCvModalOpen(true)}
      />

      {/* Minimal Top-Left Identity & Spatial Hint (Overview Mode Only) */}
      {selectedId === null && (
        <div className="pointer-events-none fixed top-20 left-4 md:left-6 z-10 max-w-md flex flex-col gap-1.5">
          <p className="font-label text-label-sm text-primary">
            {HERO_DATA.kicker}
          </p>
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Chemical Systems, Web Dev &amp; AI / ML
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Drag to orbit · Click bodies to expand · Catch &amp; fling asteroids at planets
          </p>
        </div>
      )}

      {/* Projected Hover Nameplate */}
      <HoverTooltip hoverInfo={hoverInfo} selectedId={selectedId} />

      {/* Side-by-Side Expanded Detail Window */}
      <PlanetDetailPanel
        selectedId={selectedId}
        selectedProjectFilter={selectedProjectFilter}
        soundEnabled={soundEnabled}
        prefillMessage={prefillMessage}
        onClose={handleResetView}
        onSelectBody={handleSelectBody}
        onChangeProjectFilter={setSelectedProjectFilter}
        onRequestWalkthrough={handleRequestWalkthrough}
        onClearPrefill={handleClearPrefill}
      />

      {/* Hidden-by-Default Corner Controls */}
      <BottomDock
        selectedId={selectedId}
        isOrbiting={isOrbiting}
        orbitSpeed={SPEED_OPTIONS[speedIndex]}
        soundEnabled={soundEnabled}
        isCollapsed={dockCollapsed}
        onSelectBody={handleSelectBody}
        onToggleOrbit={() => setIsOrbiting((prev) => !prev)}
        onCycleSpeed={handleCycleSpeed}
        onToggleSound={() =>
          setSoundEnabled((prev) => {
            const next = !prev;
            if (next) {
              playSoundToggleConfirm();
            }
            return next;
          })
        }
        onResetView={handleResetView}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
      />

      {/* CV Quick-View Modal */}
      <CvModal isOpen={cvModalOpen} onClose={() => setCvModalOpen(false)} />
    </div>
  );
}
