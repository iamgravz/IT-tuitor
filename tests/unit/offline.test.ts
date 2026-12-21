import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/client', () => ({ db: {}, schema: {} }));

const { bestPassage, keywords } = await import('@/services/ai/offline');

describe('offline tutor keywords', () => {
  it('keeps order and drops filler words', () => {
    expect(keywords('What does git add do?')).toEqual(['git', 'add']);
    expect(keywords('Ano ang LEFT JOIN sa SQL')).toEqual(['left', 'join', 'sql']);
  });
});

describe('bestPassage', () => {
  const md = [
    '# Staging',
    'Intro paragraph about version control.',
    '## git add',
    'The git add command moves changes into the staging area.',
    '```bash\ngit add app.js\n```',
    'IP addresses are numbers.',
  ].join('\n\n');

  it('picks the paragraph that matches whole words, with its code example', () => {
    const out = bestPassage(md, ['git', 'add']);
    expect(out).toContain('staging area');
    expect(out).toContain('git add app.js');
    expect(out).not.toContain('IP addresses');
  });
});
