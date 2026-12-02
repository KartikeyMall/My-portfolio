import {
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  X,
  Gauge,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CELESTIAL_BODIES, type CelestialId } from '../data/portfolioData';

interface BottomDockProps {
  selectedId: CelestialId | null;
  isOrbiting: boolean;
  orbitSpeed: number;
  soundEnabled: boolean;
  isCollapsed: boolean;
  onSelectBody: (id: CelestialId) => void;
  onToggleOrbit: () => void;
  onCycleSpeed: () => void;
  onToggleSound: () => void;
  onResetView: () => void;
  onToggleCollapse: () => void;
}

export function BottomDock({
  selectedId,
  isOrbiting,
  orbitSpeed,
  soundEnabled,
  isCollapsed,
  onSelectBody,
  onToggleOrbit,
  onCycleSpeed,
  onToggleSound,
  onResetView,
  onToggleCollapse,
}: BottomDockProps) {
  return (
    <div className="fixed bottom-4 left-4 md:left-6 z-20 flex flex-col items-start gap-2">
      {!isCollapsed && (
        <div
          role="region"
          aria-label="Solar system controls"
          className="w-72 rounded-lg border border-outline bg-[#1F2430]/95 p-3 shadow-2xl flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-subtle">
            <span className="font-label text-label-sm text-on-surface-variant">
              Scene Controls
            </span>
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Hide controls"
              className="inline-flex items-center justify-center w-6 h-6 rounded border border-outline bg-surface text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CELESTIAL_BODIES.map((body) => {
              const active = selectedId === body.id;
              return (
                <button
                  key={body.id}
                  type="button"
                  onClick={() => onSelectBody(body.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-label-sm font-label transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline text-on-surface-variant hover:border-primary hover:text-on-surface'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: active ? '#0F1115' : body.primaryColor,
                    }}
                    aria-hidden="true"
                  />
                  <span>{body.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-outline-subtle">
            <button
              type="button"
              onClick={onToggleOrbit}
              aria-label={isOrbiting ? 'Pause orbits' : 'Resume orbits'}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-outline bg-surface text-on-surface font-label text-label-sm hover:border-primary hover:text-primary transition-colors whitespace-nowrap cursor-pointer"
            >
              {isOrbiting ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause Orbit</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Play Orbit</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onCycleSpeed}
              aria-label="Cycle orbit speed"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-outline bg-surface text-on-surface font-mono text-label-sm tabular-nums hover:border-primary hover:text-primary transition-colors whitespace-nowrap cursor-pointer"
            >
              <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Speed {orbitSpeed}×</span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound chimes' : 'Enable sound chimes'}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-outline bg-surface text-on-surface font-label text-label-sm hover:border-primary hover:text-primary transition-colors whitespace-nowrap cursor-pointer"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Sound On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Muted</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onResetView}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-outline bg-surface text-on-surface font-label text-label-sm hover:border-primary hover:text-primary transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset View</span>
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!isCollapsed}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline bg-[#1F2430]/95 font-label text-label-sm text-on-surface-variant hover:border-primary hover:text-primary transition-colors shadow-lg cursor-pointer whitespace-nowrap"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Controls</span>
      </button>
    </div>
  );
}
