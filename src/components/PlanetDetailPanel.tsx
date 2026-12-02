import { useState, useEffect, type FormEvent } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Code2,
  BarChart3,
  Terminal,
  Layers,
  Factory,
  Network,
  Mail,
  Briefcase,
  ArrowUpRight,
  Send,
  Copy,
  Check,
  ArrowRight,
  Activity,
} from 'lucide-react';
import {
  CELESTIAL_BODIES,
  HERO_DATA,
  PROJECTS,
  SKILL_CATEGORIES,
  TIMELINE_ENTRIES,
  CONTACT_CHANNELS,
  type CelestialId,
  type ProjectItem,
  type SkillCategory,
  type ContactChannel,
} from '../data/portfolioData';
import { playPulseTone } from '../three/soundEffects';

interface PlanetDetailPanelProps {
  selectedId: CelestialId | null;
  selectedProjectFilter: 'all' | ProjectItem['id'];
  soundEnabled: boolean;
  prefillMessage: string;
  onClose: () => void;
  onSelectBody: (id: CelestialId, projectId?: ProjectItem['id']) => void;
  onChangeProjectFilter: (filter: 'all' | ProjectItem['id']) => void;
  onRequestWalkthrough: (projectTitle: string) => void;
  onClearPrefill: () => void;
}

function SkillIcon({ icon }: { icon: SkillCategory['icon'] }) {
  switch (icon) {
    case 'terminal':
      return <Terminal className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
    case 'layers':
      return <Layers className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
    case 'precision':
      return <Factory className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
    case 'hub':
      return <Network className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
  }
}

function ChannelIcon({ icon }: { icon: ContactChannel['icon'] }) {
  switch (icon) {
    case 'mail':
      return <Mail className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
    case 'code':
      return <Code2 className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
    case 'work':
      return <Briefcase className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
  }
}

function PipelineTelemetryPreview({ soundEnabled }: { soundEnabled: boolean }) {
  const [leakSimulated, setLeakSimulated] = useState(false);

  const toggleSimulation = () => {
    const next = !leakSimulated;
    setLeakSimulated(next);
    playPulseTone(soundEnabled, next);
  };

  // Normal steady linear hydraulic gradient vs sudden pressure drop around 42.4 km
  const pathPoints = leakSimulated
    ? 'M 6 16 L 60 22 L 116 29 L 138 56 L 195 62 L 254 67'
    : 'M 6 16 L 60 21 L 138 28 L 254 38';

  return (
    <div className="rounded border border-outline bg-surface-container p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Activity
            className={`w-3.5 h-3.5 ${
              leakSimulated ? 'text-[#FB7185]' : 'text-success'
            }`}
            aria-hidden="true"
          />
          <span className="font-mono text-label-sm text-on-surface tabular-nums">
            {leakSimulated
              ? 'Anomaly: Leak localized @ 42.4 km'
              : 'Steady State: ΔP nominal (0.00 bar/km)'}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleSimulation}
          className={`px-2.5 py-1 rounded font-label text-label-sm border transition-colors cursor-pointer whitespace-nowrap ${
            leakSimulated
              ? 'border-primary bg-primary text-on-primary'
              : 'border-outline bg-surface text-on-surface hover:border-primary hover:text-primary'
          }`}
        >
          {leakSimulated ? 'Reset Flow' : 'Simulate Leak'}
        </button>
      </div>

      <svg
        viewBox="0 0 260 76"
        className="w-full h-16 rounded bg-surface border border-outline-subtle"
        role="img"
        aria-label={
          leakSimulated
            ? 'Simulated pipeline pressure drop profile showing leak at 42.4 kilometers'
            : 'Normal steady pipeline pressure gradient profile'
        }
      >
        <line
          x1="0"
          y1="26"
          x2="260"
          y2="26"
          stroke="rgba(255,255,255,0.06)"
          strokeDasharray="3 3"
        />
        <line
          x1="0"
          y1="52"
          x2="260"
          y2="52"
          stroke="rgba(255,255,255,0.06)"
          strokeDasharray="3 3"
        />
        <path
          d={pathPoints}
          fill="none"
          stroke={leakSimulated ? '#FB7185' : '#34D399'}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {leakSimulated && (
          <circle
            cx="138"
            cy="56"
            r="4.2"
            fill="#FB7185"
            stroke="#0F1115"
            strokeWidth="1.5"
          />
        )}
      </svg>
    </div>
  );
}

export function PlanetDetailPanel({
  selectedId,
  selectedProjectFilter,
  soundEnabled,
  prefillMessage,
  onClose,
  onSelectBody,
  onChangeProjectFilter,
  onRequestWalkthrough,
  onClearPrefill,
}: PlanetDetailPanelProps) {
  const [activeSkillFilter, setActiveSkillFilter] = useState<string>('all');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [stagedMailto, setStagedMailto] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (prefillMessage) {
      setMessage(prefillMessage);
      setSubmitted(false);
      onClearPrefill();
    }
  }, [prefillMessage, onClearPrefill]);

  if (!selectedId) return null;

  const currentIndex = CELESTIAL_BODIES.findIndex((b) => b.id === selectedId);
  const body = CELESTIAL_BODIES[currentIndex];
  if (!body) return null;

  const prevBody =
    CELESTIAL_BODIES[
      (currentIndex - 1 + CELESTIAL_BODIES.length) % CELESTIAL_BODIES.length
    ];
  const nextBody =
    CELESTIAL_BODIES[(currentIndex + 1) % CELESTIAL_BODIES.length];

  const handleCopyEmail = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText('24ch10044@iipe.ac.in');
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleContactSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const subject = encodeURIComponent(
      `Portfolio Inquiry from ${name.trim() || 'Visitor'}`
    );
    const bodyText = encodeURIComponent(
      `Name: ${name.trim()}\nEmail: ${email.trim()}\n\n${message.trim()}`
    );
    setStagedMailto(
      `mailto:24ch10044@iipe.ac.in?subject=${subject}&body=${bodyText}`
    );
    setSubmitted(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  const visibleProjects =
    selectedProjectFilter === 'all'
      ? PROJECTS
      : PROJECTS.filter((p) => p.id === selectedProjectFilter);

  const visibleSkillCategories =
    activeSkillFilter === 'all'
      ? SKILL_CATEGORIES
      : SKILL_CATEGORIES.filter((c) => c.id === activeSkillFilter);

  return (
    <aside
      aria-label={`${body.title} details`}
      className="fixed right-4 md:right-6 top-20 bottom-6 w-[calc(100vw-2rem)] sm:w-[460px] lg:w-[520px] z-20 flex flex-col rounded-lg border border-outline bg-[#1F2430]/95 shadow-2xl overflow-hidden"
    >
      {/* Window Header */}
      <div className="px-5 py-4 border-b border-outline flex items-start justify-between gap-3 bg-surface-container">
        <div className="min-w-0 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: body.primaryColor }}
              aria-hidden="true"
            />
            <span className="font-label text-label-sm text-on-surface-variant truncate">
              {body.classification}
            </span>
          </div>
          <h2 className="font-headline text-headline-sm text-on-surface text-balance">
            {body.title}
          </h2>
          <p className="font-body text-body-md text-primary text-pretty">
            {body.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectBody(prevBody.id)}
            aria-label={`Previous: ${prevBody.title}`}
            title={`Previous: ${prevBody.shortLabel}`}
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-outline bg-surface text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onSelectBody(nextBody.id)}
            aria-label={`Next: ${nextBody.title}`}
            title={`Next: ${nextBody.shortLabel}`}
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-outline bg-surface text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail window"
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-outline bg-surface text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable Window Body */}
      <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
        {body.kind === 'star' && (
          <>
            <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
              {HERO_DATA.bio}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {HERO_DATA.highlights.map((item) => (
                <div
                  key={item.label}
                  className="rounded border border-outline bg-surface p-3 flex flex-col gap-1"
                >
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {item.label}
                  </span>
                  <span className="font-label text-label-lg text-on-surface">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-outline-subtle">
              <span className="font-label text-label-sm text-on-surface-variant">
                Explore Orbiting Bodies
              </span>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectBody('projects')}
                  className="cobalt-glow inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover cursor-pointer whitespace-nowrap"
                >
                  <span>Inspect Projects</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectBody('contact')}
                  className="cobalt-glow inline-flex items-center gap-1.5 px-4 py-2 rounded border border-outline bg-surface text-on-surface font-label text-label-lg hover:border-primary hover:text-primary cursor-pointer whitespace-nowrap"
                >
                  <span>Contact Me</span>
                </button>
              </div>
            </div>
          </>
        )}

        {body.kind === 'projects' && (
          <>
            <div className="flex flex-wrap gap-1.5 p-1 rounded bg-surface border border-outline">
              <button
                type="button"
                onClick={() => onChangeProjectFilter('all')}
                className={`px-2.5 py-1 rounded text-label-sm font-label transition-colors cursor-pointer whitespace-nowrap ${
                  selectedProjectFilter === 'all'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                All Projects (3)
              </button>
              {PROJECTS.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onChangeProjectFilter(proj.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-label-sm font-label transition-colors cursor-pointer whitespace-nowrap ${
                    selectedProjectFilter === proj.id
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        selectedProjectFilter === proj.id
                          ? '#0F1115'
                          : proj.accentColor,
                    }}
                    aria-hidden="true"
                  />
                  <span>{proj.shortName}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-4">
              {visibleProjects.map((project) => (
                <article
                  key={project.id}
                  className="rounded-md border border-outline bg-surface p-4 flex flex-col gap-3.5"
                >
                  <header className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: project.accentColor }}
                        aria-hidden="true"
                      />
                      <h3 className="font-headline text-title-md text-on-surface">
                        {project.title}
                      </h3>
                    </div>
                    <p className="font-body text-body-md text-primary">
                      {project.subtitle}
                    </p>
                  </header>

                  <div className="flex flex-wrap gap-1.5">
                    {project.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-sm bg-surface-container-high border border-outline font-label text-label-sm text-on-surface whitespace-nowrap"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface-variant">
                    <li className="flex items-start gap-2">
                      <span className="text-primary font-label text-label-lg" aria-hidden="true">
                        •
                      </span>
                      <span>
                        <strong className="text-on-surface">Problem:</strong>{' '}
                        {project.problem}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary font-label text-label-lg" aria-hidden="true">
                        •
                      </span>
                      <span>
                        <strong className="text-on-surface">Contribution:</strong>{' '}
                        {project.contribution}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary font-label text-label-lg" aria-hidden="true">
                        •
                      </span>
                      <span>
                        <strong className="text-on-surface">Result:</strong>{' '}
                        {project.result}
                      </span>
                    </li>
                  </ul>

                  {project.id === 'pipeline-digital-twin' && (
                    <PipelineTelemetryPreview soundEnabled={soundEnabled} />
                  )}

                  <footer className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-outline-subtle">
                    {project.links.map((link) => {
                      const cls =
                        link.variant === 'primary'
                          ? 'cobalt-glow inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-hover whitespace-nowrap cursor-pointer'
                          : 'cobalt-glow inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline bg-surface-container text-on-surface font-label text-label-sm hover:border-primary hover:text-primary whitespace-nowrap cursor-pointer';

                      if (link.action === 'walkthrough') {
                        return (
                          <button
                            key={link.label}
                            type="button"
                            onClick={() => onRequestWalkthrough(project.title)}
                            className={cls}
                          >
                            <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{link.label}</span>
                          </button>
                        );
                      }

                      return (
                        <a
                          key={link.label}
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cls}
                        >
                          {link.icon === 'external' ? (
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{link.label}</span>
                        </a>
                      );
                    })}
                  </footer>
                </article>
              ))}
            </div>
          </>
        )}

        {body.kind === 'skills' && (
          <>
            <div className="flex flex-wrap gap-1.5 p-1 rounded bg-surface border border-outline">
              <button
                type="button"
                onClick={() => setActiveSkillFilter('all')}
                className={`px-2.5 py-1 rounded text-label-sm font-label transition-colors cursor-pointer whitespace-nowrap ${
                  activeSkillFilter === 'all'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                All Disciplines
              </button>
              {SKILL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveSkillFilter(cat.id)}
                  className={`px-2.5 py-1 rounded text-label-sm font-label transition-colors cursor-pointer whitespace-nowrap ${
                    activeSkillFilter === cat.id
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {cat.title}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3">
              {visibleSkillCategories.map((category) => (
                <div
                  key={category.id}
                  className="rounded border border-outline bg-surface p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center gap-2">
                    <SkillIcon icon={category.icon} />
                    <h3 className="font-title text-title-md text-on-surface">
                      {category.title}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {category.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline font-label text-label-sm text-on-surface whitespace-nowrap"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {body.kind === 'experience' && (
          <div className="relative flex flex-col gap-4 pl-5 border-l border-outline">
            {TIMELINE_ENTRIES.map((entry, idx) => (
              <div
                key={entry.id}
                className="relative rounded border border-outline bg-surface p-4 flex flex-col gap-1.5"
              >
                <span
                  className={`absolute -left-[27px] top-5 w-2.5 h-2.5 rounded-full ring-4 ring-[#1F2430] ${
                    idx === 0
                      ? 'bg-primary'
                      : idx === 1
                        ? 'bg-surface-container-high border border-primary'
                        : 'bg-surface-container-high border border-outline'
                  }`}
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-title text-title-md text-on-surface">
                    {entry.title}
                  </h3>
                  <span
                    className={`font-mono text-label-sm tabular-nums ${
                      entry.periodPrimary
                        ? 'text-primary'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {entry.period}
                  </span>
                </div>
                {entry.subtitle && (
                  <p className="font-label text-label-sm text-on-surface-variant">
                    {entry.subtitle}
                  </p>
                )}
                {entry.description && (
                  <p className="font-body text-body-md text-on-surface-variant pt-0.5">
                    {entry.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {body.kind === 'contact' && (
          <>
            <div className="flex flex-col gap-2.5">
              {CONTACT_CHANNELS.map((channel) => (
                <a
                  key={channel.id}
                  href={channel.href}
                  target={channel.external ? '_blank' : undefined}
                  rel={channel.external ? 'noopener noreferrer' : undefined}
                  className="rounded border border-outline bg-surface p-3 flex items-center justify-between gap-3 hover:border-primary transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ChannelIcon icon={channel.icon} />
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-sm text-on-surface-variant">
                        {channel.label}
                      </span>
                      <span className="font-body text-body-md text-on-surface truncate">
                        {channel.value}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {channel.id === 'email' && (
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        aria-label="Copy email address"
                        title={copiedEmail ? 'Copied!' : 'Copy email'}
                        className="inline-flex items-center justify-center w-7 h-7 rounded border border-outline bg-surface-container text-on-surface-variant hover:border-primary hover:text-primary cursor-pointer"
                      >
                        {copiedEmail ? (
                          <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    )}
                    <ArrowUpRight
                      className="w-4 h-4 text-on-surface-variant shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </a>
              ))}
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="rounded border border-outline bg-surface p-4 flex flex-col gap-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface">
                    Name
                  </span>
                  <input
                    type="text"
                    name="name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded bg-surface-container border border-outline px-3 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface">
                    Email
                  </span>
                  <input
                    type="email"
                    name="email"
                    inputMode="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded bg-surface-container border border-outline px-3 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface">
                  Message
                </span>
                <textarea
                  name="message"
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share details about your team, internship role, or engineering project..."
                  className="w-full rounded bg-surface-container border border-outline px-3 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  className="cobalt-glow inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Send Message</span>
                </button>

                {submitted && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center gap-2 font-label text-label-sm text-success"
                  >
                    <span>Message staged for 24ch10044@iipe.ac.in</span>
                    {stagedMailto && (
                      <a
                        href={stagedMailto}
                        className="underline text-primary hover:text-primary-hover whitespace-nowrap"
                      >
                        Open in Email App
                      </a>
                    )}
                  </div>
                )}
              </div>
            </form>
          </>
        )}
      </div>
    </aside>
  );
}
