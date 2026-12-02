import { useState, useEffect } from 'react';
import { FileText, Menu, X } from 'lucide-react';
import {
  CELESTIAL_BODIES,
  NAV_ITEMS,
  type CelestialId,
} from '../data/portfolioData';

interface NavbarProps {
  selectedId: CelestialId | null;
  onSelectBody: (id: CelestialId) => void;
  onResetView: () => void;
  onOpenCv: () => void;
}

export function Navbar({
  selectedId,
  onSelectBody,
  onResetView,
  onOpenCv,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeNavGroup = selectedId
    ? CELESTIAL_BODIES.find((b) => b.id === selectedId)?.navGroup ?? null
    : null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="fixed top-0 inset-x-0 z-30 bg-[#0F1115]/92 border-b border-outline">
      <nav
        aria-label="Primary Navigation"
        className="max-w-7xl mx-auto px-4 md:px-page-margin h-16 flex items-center justify-between gap-8"
      >
        <button
          type="button"
          onClick={() => {
            onResetView();
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-on-surface hover:text-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container border border-outline font-label text-label-sm text-primary">
            KM
          </span>
          <span className="font-label text-label-lg">Kartikey Mall</span>
        </button>

        <div className="hidden md:flex items-center gap-8">
          {NAV_ITEMS.map((item) => {
            const isActive = activeNavGroup === item.navGroup;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onSelectBody(item.targetId)}
                className={`font-label text-label-lg transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-primary'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCv}
            className="cobalt-glow inline-flex items-center gap-1.5 px-3 py-2 md:px-4 rounded border border-primary text-primary bg-transparent font-label text-label-lg hover:bg-primary-muted hover:text-on-primary-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Download CV</span>
          </button>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline text-on-surface hover:border-primary hover:text-primary cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div className="md:hidden bg-surface-container border-t border-outline px-page-margin py-4">
          <div className="flex flex-col gap-3">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onSelectBody(item.targetId);
                  setMobileMenuOpen(false);
                }}
                className={`text-left font-label text-label-lg py-1 cursor-pointer ${
                  activeNavGroup === item.navGroup
                    ? 'text-primary'
                    : 'text-on-surface hover:text-primary'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
