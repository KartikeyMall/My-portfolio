import { useEffect } from 'react';
import { X, Mail, Printer, Download } from 'lucide-react';
import {
  CV_SUMMARY,
  HERO_DATA,
  PROJECTS,
  SKILL_CATEGORIES,
  TIMELINE_ENTRIES,
} from '../data/portfolioData';

interface CvModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function downloadFormattedCv() {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Kartikey Mall — Curriculum Vitae</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #111827; max-width: 780px; margin: 36px auto; padding: 0 24px; line-height: 1.5; }
  h1 { margin: 0; font-size: 26px; }
  .sub { color: #4B5563; margin: 4px 0 16px; font-size: 14px; }
  h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.06em; color: #2563EB; border-bottom: 1px solid #E5E7EB; padding-bottom: 4px; margin-top: 22px; }
  p, li { font-size: 14px; }
  ul { padding-left: 18px; }
</style>
</head>
<body>
  <h1>Kartikey Mall</h1>
  <div class="sub">B.Tech. Chemical Engineering • IIPE Visakhapatnam (9.04 CGPA) • 24ch10044@iipe.ac.in</div>
  <p>${HERO_DATA.bio}</p>
  <h2>Education & Leadership</h2>
  <ul>
    ${TIMELINE_ENTRIES.map(
      (e) =>
        `<li><strong>${e.title}</strong> (${e.period})${e.subtitle ? ` — ${e.subtitle}` : ''}${e.description ? `<br/>${e.description}` : ''}</li>`
    ).join('\n')}
  </ul>
  <h2>Featured Projects</h2>
  <ul>
    ${PROJECTS.map(
      (p) =>
        `<li><strong>${p.title}</strong> (${p.tags.join(', ')}): ${p.contribution} ${p.result}</li>`
    ).join('\n')}
  </ul>
  <h2>Technical Skills</h2>
  <ul>
    ${SKILL_CATEGORIES.map(
      (c) => `<li><strong>${c.title}:</strong> ${c.skills.join(', ')}</li>`
    ).join('\n')}
  </ul>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Kartikey_Mall_CV.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function CvModal({ isOpen, onClose }: CvModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-surface/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="card-surface bg-surface-container rounded-lg max-w-2xl w-full p-6 md:p-8 flex flex-col gap-5 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-outline pb-4">
          <div>
            <h3
              id="cv-modal-title"
              className="font-headline text-headline-sm text-on-surface"
            >
              {CV_SUMMARY.title}
            </h3>
            <p className="font-label text-label-sm text-on-surface-variant">
              {CV_SUMMARY.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close resume preview"
            className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline text-on-surface-variant hover:border-primary hover:text-primary cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 font-body text-body-md text-on-surface-variant">
          {CV_SUMMARY.sections.map((section) => (
            <p key={section.label}>
              <strong className="text-on-surface">{section.label}:</strong>{' '}
              {section.text}
            </p>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-outline-subtle">
          <button
            type="button"
            onClick={downloadFormattedCv}
            className="cobalt-glow inline-flex items-center gap-2 px-4 py-2 rounded border border-outline bg-surface text-on-surface font-label text-label-lg hover:border-primary hover:text-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Download File</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="cobalt-glow inline-flex items-center gap-2 px-4 py-2 rounded border border-outline bg-surface text-on-surface font-label text-label-lg hover:border-primary hover:text-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Print / PDF</span>
          </button>

          <a
            href={`mailto:${CV_SUMMARY.email}?subject=Resume%20Request%20%E2%80%94%20Kartikey%20Mall`}
            className="cobalt-glow inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover whitespace-nowrap shrink-0"
          >
            <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Request PDF via Email</span>
          </a>
        </div>
      </div>
    </div>
  );
}
