import { CELESTIAL_BODIES, PROJECTS } from '../data/portfolioData';
import type { HoverScreenInfo } from './SolarSystemCanvas';

interface HoverTooltipProps {
  hoverInfo: HoverScreenInfo | null;
  selectedId: string | null;
}

export function HoverTooltip({ hoverInfo, selectedId }: HoverTooltipProps) {
  if (!hoverInfo) return null;

  // Hide planet tooltip when that planet is already focused, unless hovering a specific project satellite
  if (hoverInfo.id === selectedId && !hoverInfo.projectId) return null;

  const body = CELESTIAL_BODIES.find((b) => b.id === hoverInfo.id);
  if (!body) return null;

  const project = hoverInfo.projectId
    ? PROJECTS.find((p) => p.id === hoverInfo.projectId)
    : null;

  const title = project ? project.title : body.title;
  const sub = project
    ? 'Project Satellite · Click to inspect'
    : body.classification;
  const dotColor = project ? project.accentColor : body.primaryColor;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        transform: `translate3d(${Math.round(hoverInfo.x)}px, ${Math.round(hoverInfo.y)}px, 0) translate(-50%, -100%)`,
      }}
      className="pointer-events-none fixed top-0 left-0 z-20 px-3 py-1.5 rounded bg-[#1F2430]/95 border border-outline shadow-lg whitespace-nowrap"
    >
      <div className="flex items-center gap-2">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: dotColor }}
          aria-hidden="true"
        />
        <span className="font-label text-label-lg text-on-surface">
          {title}
        </span>
      </div>
      <p className="font-label text-label-sm text-on-surface-variant">{sub}</p>
    </div>
  );
}
