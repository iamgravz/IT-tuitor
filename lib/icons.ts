import {
  Award, Boxes, BrainCircuit, Bug, Cloud, Code2, Cpu, Database, Flame, GitBranch, GitCommitHorizontal, GitMerge, Globe,
  GraduationCap, Infinity as InfinityIcon, ListChecks, Network, SearchX, ShieldCheck, Target, Workflow, Zap, type LucideIcon,
} from 'lucide-react';

/** Icons stored by name in the database (subjects, badges). Unknown names fall back to a generic icon. */
const ICONS: Record<string, LucideIcon> = {
  Boxes, BrainCircuit, Bug, Cloud, Code2, Cpu, Database, Flame, GitBranch, GitCommitHorizontal, GitMerge, Globe, GraduationCap,
  Infinity: InfinityIcon, ListChecks, Network, SearchX, ShieldCheck, Target, Workflow, Zap,
};

export function iconFor(name: string, fallback: LucideIcon = Award): LucideIcon {
  return ICONS[name] ?? fallback;
}
