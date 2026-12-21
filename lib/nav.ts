import {
  BookOpen, Bot, ChartNoAxesColumn, ClipboardCheck, Code2, GitBranch, GraduationCap, House, Layers, Route,
  ShieldCheck, SquareTerminal, User, type LucideIcon,
} from 'lucide-react';

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavSection = { label: string | null; items: NavItem[] };

/** The sidebar, grouped the way students work: learn, practise, get assessed. */
export const NAV_SECTIONS: NavSection[] = [
  { label: null, items: [{ href: '/dashboard', label: 'Home', icon: House }] },
  {
    label: 'Learn',
    items: [
      { href: '/subjects', label: 'Subjects', icon: Layers },
      { href: '/learn', label: 'Roadmap', icon: Route },
      { href: '/books', label: 'Library', icon: BookOpen },
    ],
  },
  {
    label: 'Practice',
    items: [
      { href: '/ide', label: 'IDE', icon: SquareTerminal },
      { href: '/practice', label: 'Challenges', icon: Code2 },
      { href: '/git', label: 'Git', icon: GitBranch },
    ],
  },
  {
    label: 'Assess',
    items: [
      { href: '/quizzes', label: 'Quizzes', icon: ClipboardCheck },
      { href: '/exams', label: 'Exams', icon: GraduationCap },
    ],
  },
  { label: 'AI', items: [{ href: '/tutor', label: 'NEXA', icon: Bot }] },
  {
    label: 'Personal',
    items: [
      { href: '/progress', label: 'Progress', icon: ChartNoAxesColumn },
      { href: '/profile', label: 'Profile', icon: User },
    ],
  },
];

/** Rendered only for admins, by the server. */
export const ADMIN_SECTION: NavSection = { label: 'Admin', items: [{ href: '/admin', label: 'Admin', icon: ShieldCheck }] };

export const ALL_NAV: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);

/** The bottom bar on phones: the five places students go most. */
export const MOBILE_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: House },
  { href: '/subjects', label: 'Learn', icon: Layers },
  { href: '/tutor', label: 'NEXA', icon: Bot },
  { href: '/ide', label: 'IDE', icon: SquareTerminal },
  { href: '/profile', label: 'Profile', icon: User },
];

export function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard';
  if (href === '/subjects') return ['/subjects', '/modules', '/lessons'].some((p) => pathname.startsWith(p));
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Labels for the first path segment; deeper segments come from the page or a title-cased slug. */
export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: 'Home', subjects: 'Subjects', modules: 'Modules', lessons: 'Lessons', learn: 'Roadmap', books: 'Library',
  ide: 'IDE', practice: 'Challenges', git: 'Git', quizzes: 'Quizzes', exams: 'Exams', tutor: 'NEXA',
  progress: 'Progress', profile: 'Profile', admin: 'Admin',
};

export function titleFromSlug(slug: string): string {
  return decodeURIComponent(slug).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
