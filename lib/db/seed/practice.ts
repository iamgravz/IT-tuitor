// Development seed: coding challenges and badges.
// Challenges are JavaScript. Each starts with buggy or empty code; tests call the named function.

import type { BadgeRule, ChallengeTest } from '../schema';

type Challenge = {
  slug: string; title: string; subject: string; difficulty: 'beginner' | 'intermediate' | 'advanced';
  prompt: string; functionName: string; starterCode: string; tests: ChallengeTest[]; hints: string[]; xp: number;
};

export const CHALLENGES: Challenge[] = [
  {
    slug: 'fix-the-average', title: 'Fix the average', subject: 'programming', difficulty: 'beginner', xp: 50,
    functionName: 'average',
    prompt: '`average(nums)` should return the average of a list of numbers, and **0 for an empty list**. Two tests pass already. Find the stubborn bug.',
    starterCode: `function average(nums) {
  let sum = 0;
  for (const n of nums) {
    sum += n;
  }
  return sum / nums.length;
}
`,
    tests: [
      { name: 'average([2, 4, 6]) is 4', args: [[2, 4, 6]], expected: 4 },
      { name: 'average([10]) is 10', args: [[10]], expected: 10 },
      { name: 'average([]) is 0', args: [[]], expected: 0 },
    ],
    hints: ['What is 0 / 0 in JavaScript?', 'Return early when nums.length is 0.'],
  },
  {
    slug: 'find-the-max', title: 'Find the maximum', subject: 'programming', difficulty: 'beginner', xp: 50,
    functionName: 'findMax',
    prompt: '`findMax(nums)` should return the largest number. It works for positive numbers. Does it work when every number is negative?',
    starterCode: `function findMax(nums) {
  let max = 0;
  for (const n of nums) {
    if (n > max) max = n;
  }
  return max;
}
`,
    tests: [
      { name: 'findMax([3, 9, 2]) is 9', args: [[3, 9, 2]], expected: 9 },
      { name: 'findMax([7]) is 7', args: [[7]], expected: 7 },
      { name: 'findMax([-5, -2, -9]) is -2', args: [[-5, -2, -9]], expected: -2 },
    ],
    hints: ['What if no number is bigger than the starting value of max?', 'Start max at nums[0] instead of 0.'],
  },
  {
    slug: 'fizzbuzz', title: 'FizzBuzz', subject: 'programming', difficulty: 'beginner', xp: 40,
    functionName: 'fizzBuzz',
    prompt: 'Return `"Fizz"` for multiples of 3, `"Buzz"` for multiples of 5, `"FizzBuzz"` for multiples of both, and the number as a string otherwise.',
    starterCode: `function fizzBuzz(n) {
  // Your code here
}
`,
    tests: [
      { name: 'fizzBuzz(3) is "Fizz"', args: [3], expected: 'Fizz' },
      { name: 'fizzBuzz(10) is "Buzz"', args: [10], expected: 'Buzz' },
      { name: 'fizzBuzz(15) is "FizzBuzz"', args: [15], expected: 'FizzBuzz' },
      { name: 'fizzBuzz(7) is "7"', args: [7], expected: '7' },
    ],
    hints: ['Check the "both" case first.', 'n % 15 === 0 means divisible by 3 and 5.'],
  },
  {
    slug: 'count-vowels', title: 'Count the vowels', subject: 'programming', difficulty: 'beginner', xp: 40,
    functionName: 'countVowels',
    prompt: '`countVowels(text)` returns how many vowels (a, e, i, o, u) are in the text, **upper or lower case**.',
    starterCode: `function countVowels(text) {
  let count = 0;
  for (const ch of text) {
    if ('aeiou'.includes(ch)) count++;
  }
  return count;
}
`,
    tests: [
      { name: 'countVowels("hello") is 2', args: ['hello'], expected: 2 },
      { name: 'countVowels("") is 0', args: [''], expected: 0 },
      { name: 'countVowels("GIT Push") is 2', args: ['GIT Push'], expected: 2 },
    ],
    hints: ['"I" is not in "aeiou".', 'Lower-case the character before checking.'],
  },
  {
    slug: 'is-palindrome', title: 'Palindrome check', subject: 'programming', difficulty: 'intermediate', xp: 60,
    functionName: 'isPalindrome',
    prompt: 'Return `true` if the text reads the same backwards, **ignoring case, spaces and punctuation**. "A man, a plan, a canal: Panama" is a palindrome.',
    starterCode: `function isPalindrome(text) {
  return text === text.split('').reverse().join('');
}
`,
    tests: [
      { name: '"racecar" is a palindrome', args: ['racecar'], expected: true },
      { name: '"git" is not', args: ['git'], expected: false },
      { name: '"Race Car" is a palindrome', args: ['Race Car'], expected: true },
      { name: '"A man, a plan, a canal: Panama" is a palindrome', args: ['A man, a plan, a canal: Panama'], expected: true },
    ],
    hints: ['Clean the text first: lower-case it and keep only letters and digits.', "text.toLowerCase().replace(/[^a-z0-9]/g, '')"],
  },
  {
    slug: 'group-by-status', title: 'Group tickets by status', subject: 'software-engineering', difficulty: 'intermediate', xp: 70,
    functionName: 'countByStatus',
    prompt: 'Given tickets like `{ id: 1, status: "open" }`, return an object counting each status: `{ open: 2, closed: 1 }`.',
    starterCode: `function countByStatus(tickets) {
  const counts = {};
  // Your code here
  return counts;
}
`,
    tests: [
      { name: 'counts open and closed', args: [[{ id: 1, status: 'open' }, { id: 2, status: 'closed' }, { id: 3, status: 'open' }]], expected: { open: 2, closed: 1 } },
      { name: 'empty list gives {}', args: [[]], expected: {} },
    ],
    hints: ['Loop over the tickets.', 'counts[t.status] = (counts[t.status] ?? 0) + 1'],
  },
];

export const BADGES: Array<{ slug: string; name: string; description: string; icon: string; rule: BadgeRule }> = [
  { slug: 'first-commit', name: 'First Commit', description: 'Finished your first lesson.', icon: 'GitCommitHorizontal', rule: { kind: 'subject_lessons', subject: '*', min: 1 } },
  { slug: 'branch-master', name: 'Branch Master', description: 'Finished 6 Git & GitHub lessons.', icon: 'GitBranch', rule: { kind: 'subject_lessons', subject: 'git-github', min: 6 } },
  { slug: 'merge-conflict-warrior', name: 'Merge Conflict Warrior', description: 'Completed the Git lab simulation.', icon: 'GitMerge', rule: { kind: 'git_lab' } },
  { slug: 'sql-survivor', name: 'SQL Survivor', description: 'Finished 2 Database lessons.', icon: 'Database', rule: { kind: 'subject_lessons', subject: 'database', min: 2 } },
  { slug: 'bug-hunter', name: 'Bug Hunter', description: 'Passed 3 coding challenges.', icon: 'Bug', rule: { kind: 'challenge_passed', min: 3 } },
  { slug: '404-survivor', name: '404 Survivor', description: 'Got a question right after getting it wrong.', icon: 'SearchX', rule: { kind: 'wrong_then_right' } },
  { slug: 'perfectionist', name: 'Perfectionist', description: 'Scored 100% on a quiz.', icon: 'Target', rule: { kind: 'quiz_perfect' } },
  { slug: 'quiz-regular', name: 'Quiz Regular', description: 'Completed 5 quizzes.', icon: 'ListChecks', rule: { kind: 'quizzes_completed', min: 5 } },
  { slug: 'exam-ready', name: 'Exam Ready', description: 'Passed an exam.', icon: 'GraduationCap', rule: { kind: 'exam_passed' } },
  { slug: 'on-fire', name: 'On Fire', description: 'Kept a 7-day streak.', icon: 'Flame', rule: { kind: 'streak', days: 7 } },
  { slug: 'xp-1000', name: 'Kilobyte', description: 'Earned 1,000 XP.', icon: 'Zap', rule: { kind: 'xp_total', min: 1000 } },
];
