export type CelestialId =
  | 'about'
  | 'projects'
  | 'skills'
  | 'experience'
  | 'contact';

export type CelestialKind = 'star' | 'projects' | 'skills' | 'experience' | 'contact';

export interface CelestialBodyMeta {
  id: CelestialId;
  navGroup: CelestialId;
  shortLabel: string;
  title: string;
  classification: string;
  subtitle: string;
  kind: CelestialKind;
  orbitRadius: number;
  orbitSpeed: number;
  orbitInclination: number;
  initialAngle: number;
  bodyRadius: number;
  primaryColor: string;
  secondaryColor: string;
  ringType: 'corona' | 'project-system' | 'multi-ring' | 'satellites' | 'beacon';
}

export interface ProjectLink {
  label: string;
  href?: string;
  variant: 'primary' | 'secondary';
  icon: 'external' | 'code' | 'analytics';
  action?: 'walkthrough';
}

export interface ProjectItem {
  id: 'twacha' | 'interactup' | 'pipeline-digital-twin';
  shortName: string;
  title: string;
  subtitle: string;
  accentColor: string;
  tags: string[];
  problem: string;
  contribution: string;
  result: string;
  links: ProjectLink[];
}

export interface SkillCategory {
  id: string;
  title: string;
  icon: 'terminal' | 'layers' | 'precision' | 'hub';
  skills: string[];
}

export interface TimelineEntry {
  id: string;
  title: string;
  period: string;
  periodPrimary?: boolean;
  subtitle?: string;
  description?: string;
}

export interface ContactChannel {
  id: string;
  label: string;
  value: string;
  href: string;
  icon: 'mail' | 'code' | 'work';
  external?: boolean;
}

export const NAV_ITEMS: Array<{
  label: string;
  targetId: CelestialId;
  navGroup: CelestialId;
}> = [
  { label: 'About', targetId: 'about', navGroup: 'about' },
  { label: 'Projects', targetId: 'projects', navGroup: 'projects' },
  { label: 'Skills', targetId: 'skills', navGroup: 'skills' },
  { label: 'Experience', targetId: 'experience', navGroup: 'experience' },
  { label: 'Contact', targetId: 'contact', navGroup: 'contact' },
];

export const CELESTIAL_BODIES: CelestialBodyMeta[] = [
  {
    id: 'about',
    navGroup: 'about',
    shortLabel: 'Core Star',
    title: 'Kartikey Mall',
    classification: 'Central Star · Identity & About',
    subtitle: 'Chemical Engineering · Web Development · AI & Machine Learning',
    kind: 'star',
    orbitRadius: 0,
    orbitSpeed: 0,
    orbitInclination: 0,
    initialAngle: 0,
    bodyRadius: 2.35,
    primaryColor: '#5B8CFF',
    secondaryColor: '#F59E0B',
    ringType: 'corona',
  },
  {
    id: 'projects',
    navGroup: 'projects',
    shortLabel: 'Projects',
    title: 'Featured Projects',
    classification: 'Orbit 01 · 3 Engineering Builds',
    subtitle: 'Applied AI Platforms, Web Architecture & Digital Twins',
    kind: 'projects',
    orbitRadius: 7.4,
    orbitSpeed: 0.22,
    orbitInclination: 0.05,
    initialAngle: 0.65,
    bodyRadius: 1.22,
    primaryColor: '#5B8CFF',
    secondaryColor: '#34D399',
    ringType: 'project-system',
  },
  {
    id: 'skills',
    navGroup: 'skills',
    shortLabel: 'Skills',
    title: 'Engineering Skills & Tools',
    classification: 'Orbit 02 · Technical Stack',
    subtitle: 'Languages, Frameworks, Simulation & Chemical Engineering',
    kind: 'skills',
    orbitRadius: 12.2,
    orbitSpeed: 0.14,
    orbitInclination: -0.05,
    initialAngle: 2.55,
    bodyRadius: 1.1,
    primaryColor: '#818CF8',
    secondaryColor: '#5B8CFF',
    ringType: 'multi-ring',
  },
  {
    id: 'experience',
    navGroup: 'experience',
    shortLabel: 'Experience',
    title: 'Experience & Education',
    classification: 'Orbit 03 · Academic & Leadership',
    subtitle: 'IIPE Visakhapatnam (9.04 CGPA) & Technical Chapters',
    kind: 'experience',
    orbitRadius: 17.0,
    orbitSpeed: 0.1,
    orbitInclination: 0.04,
    initialAngle: 4.35,
    bodyRadius: 1.04,
    primaryColor: '#94A3B8',
    secondaryColor: '#F59E0B',
    ringType: 'satellites',
  },
  {
    id: 'contact',
    navGroup: 'contact',
    shortLabel: 'Contact',
    title: 'Get in Touch',
    classification: 'Orbit 04 · Communications Relay',
    subtitle: 'Internships, Research Collaborations & Engineering Projects',
    kind: 'contact',
    orbitRadius: 21.6,
    orbitSpeed: 0.072,
    orbitInclination: -0.03,
    initialAngle: 5.55,
    bodyRadius: 0.96,
    primaryColor: '#38BDF8',
    secondaryColor: '#5B8CFF',
    ringType: 'beacon',
  },
];

export const HERO_DATA = {
  kicker: 'B.Tech. Chemical Engineering • IIPE Visakhapatnam',
  headline: 'Kartikey Mall — Chemical Engineering, Web Dev & AI/ML',
  bio: 'Undergraduate engineer at the Indian Institute of Petroleum & Energy (9.04 CGPA) with strong interests in Chemical Engineering, Web Development, Artificial Intelligence, and Machine Learning. I combine process engineering rigor with modern full-stack development and applied ML to build physics-informed digital twins, intelligent platforms, and responsive web experiences.',
  highlights: [
    { label: 'Institution', value: 'IIPE Visakhapatnam' },
    { label: 'Academic Standing', value: '9.04 CGPA (2024–2028)' },
    { label: 'Interests', value: 'Web Dev · AI & ML · Computational Systems' },
  ],
};

export const PROJECTS: ProjectItem[] = [
  {
    id: 'twacha',
    shortName: 'Twacha AI',
    title: 'Twacha — SkinSense AI',
    subtitle: 'Environment-Responsive Skincare & Shade Analysis Platform',
    accentColor: '#F59E0B',
    tags: ['Python', 'TypeScript', 'JavaScript APIs'],
    problem:
      'Generic skincare tools ignore regional UV, AQI, humidity shifts, and diverse Indian skin tones.',
    contribution:
      'Engineered an adaptive routine engine, skin profiling flow, and browser-based cosmetic shade analysis prototype.',
    result:
      'Shipped a live interactive MVP delivering climate-aware preventive guidance and product discovery.',
    links: [
      {
        label: 'Live Demo',
        href: 'https://kartikeymall-fantastic-train.vercel.app/',
        variant: 'primary',
        icon: 'external',
      },
      {
        label: 'GitHub Repo',
        href: 'https://github.com/KartikeyMall/Twacha-Skinsense-AI',
        variant: 'secondary',
        icon: 'code',
      },
    ],
  },
  {
    id: 'interactup',
    shortName: 'InteractUp',
    title: 'InteractUp — Platform Redesign',
    subtitle: 'Responsive UI/UX Overhaul & Frontend Architecture',
    accentColor: '#5B8CFF',
    tags: ['React', 'TypeScript', 'Tailwind CSS'],
    problem:
      'Legacy interface suffered from cluttered information hierarchy and high-friction mobile navigation.',
    contribution:
      'Redesigned the component layout, responsive CSS Grid structure, and interactive state feedback across viewports.',
    result:
      'Deployed a fast, mobile-first web experience on Vercel with streamlined user flows and clean visual contrast.',
    links: [
      {
        label: 'Live Demo',
        href: 'https://interactup-blush.vercel.app',
        variant: 'primary',
        icon: 'external',
      },
      {
        label: 'GitHub Repo',
        href: 'https://github.com/KartikeyMall',
        variant: 'secondary',
        icon: 'code',
      },
    ],
  },
  {
    id: 'pipeline-digital-twin',
    shortName: 'Digital Twin',
    title: 'Pipeline Leak Digital Twin',
    subtitle: 'Physics-Informed ML Telemetry & Localization Prototype',
    accentColor: '#34D399',
    tags: ['Python', 'Streamlit', 'Scikit-learn'],
    problem:
      'Crude-oil pipelines require rapid leak detection, severity grading, and spatial localization from sensor telemetry.',
    contribution:
      'Paired Random Forest classifiers and Extra Trees regression with mass-balance and pressure-drop residual analysis.',
    result:
      'Built a Streamlit diagnostic dashboard displaying live pressure/flow profiles and comparative model validation metrics.',
    links: [
      {
        label: 'GitHub Repo',
        href: 'https://github.com/KartikeyMall/crude-oil-pipeline-digital-twin',
        variant: 'primary',
        icon: 'code',
      },
      {
        label: 'Request Walkthrough',
        variant: 'secondary',
        icon: 'analytics',
        action: 'walkthrough',
      },
    ],
  },
];

export const SKILL_CATEGORIES: SkillCategory[] = [
  {
    id: 'languages',
    title: 'Languages',
    icon: 'terminal',
    skills: ['Python', 'C', 'TypeScript', 'JavaScript'],
  },
  {
    id: 'frameworks',
    title: 'Frameworks & Libraries',
    icon: 'layers',
    skills: ['Scikit-learn', 'Streamlit', 'React', 'Tailwind CSS'],
  },
  {
    id: 'tools',
    title: 'Engineering Tools',
    icon: 'precision',
    skills: ['MATLAB', 'ANSYS (Basic)', 'Power BI', 'MS-Excel', 'Git & Vercel'],
  },
  {
    id: 'concepts',
    title: 'Engineering Concepts',
    icon: 'hub',
    skills: [
      'Process Optimization',
      'Digital Twins',
      'Mass & Pressure-Drop Balance',
      'Applied AI / ML',
      'Data Science',
    ],
  },
];

export const TIMELINE_ENTRIES: TimelineEntry[] = [
  {
    id: 'iipe',
    title: 'B.Tech. Chemical Engineering',
    period: '2024 – 2028',
    periodPrimary: true,
    subtitle: 'Indian Institute of Petroleum & Energy (IIPE), Visakhapatnam • CGPA: 9.04',
    description:
      'Focused on process optimization, computational engineering, fluid mechanics, and sustainable energy technologies.',
  },
  {
    id: 'career-catalyst',
    title: 'Founder & General Secretary — Career Catalyst Club',
    period: 'IIPE Visakhapatnam',
    description:
      'Founded and lead student career-readiness programming, coordinating technical workshops, resume clinics, and peer mentorship cohorts.',
  },
  {
    id: 'aiche-aapg',
    title: 'Sponsorship Officer (AIChE) & Technical Volunteer (AAPG)',
    period: 'Student Chapters',
    description:
      'Drive industry sponsorship outreach for the AIChE Chemical Engineering chapter and support technical seminars with the AAPG energy chapter.',
  },
  {
    id: 'jnv',
    title: 'Jawahar Navodaya Vidyalaya, Mau (Class XII & X)',
    period: '2021 – 2023',
    subtitle: 'Class XII: 95.2% (2023) • Class X: 96.4% (2021) • Qualified JEE Mains & JEE Advanced 2024',
  },
];

export const CONTACT_CHANNELS: ContactChannel[] = [
  {
    id: 'email',
    label: 'Email',
    value: '24ch10044@iipe.ac.in',
    href: 'mailto:24ch10044@iipe.ac.in',
    icon: 'mail',
    external: false,
  },
  {
    id: 'github',
    label: 'GitHub',
    value: 'github.com/KartikeyMall',
    href: 'https://github.com/KartikeyMall',
    icon: 'code',
    external: true,
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    value: 'kartikey-mall-b593a2322',
    href: 'https://www.linkedin.com/in/kartikey-mall-b593a2322',
    icon: 'work',
    external: true,
  },
];

export const CV_SUMMARY = {
  title: 'Kartikey Mall — Curriculum Vitae',
  subtitle: 'B.Tech. Chemical Engineering • IIPE Visakhapatnam • 9.04 CGPA',
  email: '24ch10044@iipe.ac.in',
  sections: [
    {
      label: 'Focus',
      text: 'Web Development, Artificial Intelligence, Machine Learning, Process Optimization, and Computational Engineering.',
    },
    {
      label: 'Core Projects',
      text: 'Twacha – SkinSense AI, InteractUp Platform Redesign, Crude-Oil Pipeline Leak Detection Digital Twin.',
    },
    {
      label: 'Tools',
      text: 'Python, C, TypeScript, Scikit-learn, Streamlit, React, MATLAB, ANSYS, Power BI, MS-Excel.',
    },
    {
      label: 'Leadership',
      text: 'Founder & General Secretary (Career Catalyst Club), Sponsorship Officer (AIChE), Technical Volunteer (AAPG).',
    },
  ],
};
