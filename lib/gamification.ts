// Levels from XP. Pure, so the browser can animate XP gains with the same numbers as the server.
// Level n starts at 50 * (n - 1)^2 XP: 0, 50, 200, 450, 800, 1250, 1800, 2450, 3200 ...
// Early levels come quickly; later ones take steady work.

export function xpForLevel(level: number): number {
  return 50 * (level - 1) ** 2;
}

export function levelFromXp(xp: number): { level: number; current: number; next: number; progress: number } {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  const current = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, current, next, progress: Math.min(100, Math.round(((xp - current) / (next - current)) * 100)) };
}

export const LEVEL_TITLES = [
  'Hello World', 'Script Kiddie', 'Junior Dev', 'Bug Hunter', 'Code Reviewer',
  'Stack Tracer', 'Merge Master', 'Senior Dev', 'Tech Lead', 'Architect',
];

export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(level, LEVEL_TITLES.length) - 1];
}
