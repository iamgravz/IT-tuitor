// The demo quiz: five Git questions. Each wrong answer has an explanation; a concept that can be
// missed twice has a second, different explanation, and some questions carry their own joke.

/**
 * @typedef {object} Question
 * @property {string} q
 * @property {string} topic
 * @property {string} concept        a repeated mistake is recognised by this, across questions
 * @property {string[]} options
 * @property {number} answer         index into options
 * @property {{ wrong: string, again?: string }} explain
 * @property {import('../src/personality/types.js').QuestionAside} [aside]
 */

/** Names shown in the results for each concept. @type {Record<string, string>} */
export const CONCEPT_LABELS = {
  'git-staging': 'Staging (git add)',
  'git-commit': 'Commits',
  'git-push': 'Push & remotes',
  'git-merge-conflict': 'Merge conflicts',
};

/** @type {Question[]} */
export const QUESTIONS = [
  { q: 'What command stages a file?', topic: 'Git', concept: 'git-staging',
    options: ['git push', 'git add', 'git commit', 'git status'], answer: 1,
    explain: {
      wrong: '`git add` puts changes in the staging area. `git push` comes much later: it sends commits to the remote repository.\n\nWorking Directory\n↓ git add\nStaging Area\n↓ git commit\nLocal Repository\n↓ git push\nGitHub',
      again: 'Another way to see it: the staging area is your "ready to submit" folder. `git add` puts files in it, `git commit` seals the folder, and `git push` hands it to GitHub. Staging is always step one.',
    },
    aside: { en: 'Pushing right away is like submitting the assignment before it\'s ready. 😂', fil: 'Nag-push ka agad. Parang nag-submit ka agad kahit hindi pa ready ang assignment. 😂' } },
  { q: 'Which command records the staged changes in your local repository?', topic: 'Git', concept: 'git-commit',
    options: ['git add', 'git commit', 'git push', 'git clone'], answer: 1,
    explain: { wrong: '`git commit` saves a snapshot of whatever is in the staging area into your local repository. Nothing leaves your computer yet.' } },
  { q: 'You ran git add and git commit. Which command uploads the commit to GitHub?', topic: 'Git', concept: 'git-push',
    options: ['git pull', 'git fetch', 'git push', 'git merge'], answer: 2,
    explain: { wrong: '`git push` sends your local commits to the remote. `git pull` and `git fetch` go the other direction: they bring changes down.' },
    aside: { en: 'Committed but not pushed: like feelings you still haven\'t said out loud. 😂', fil: 'Nag-commit ka na, pero hindi pa naka-push. Parang feelings mo—hindi mo pa rin sinasabi. 😂' } },
  { q: 'Which command stages changes for the next commit?', topic: 'Git', concept: 'git-staging',
    options: ['git commit -a', 'git add', 'git push', 'git log'], answer: 1,
    explain: {
      wrong: '`git add` stages changes. `git commit -a` skips staging for tracked files, which is a shortcut, not staging itself.',
      again: 'Another way to see it: the staging area is your "ready to submit" folder. `git add` puts files in it, `git commit` seals the folder, and `git push` hands it to GitHub. Staging is always step one.',
    } },
  { q: 'Two branches changed the same line of the same file. What happens when you merge them?', topic: 'Git', concept: 'git-merge-conflict',
    options: ['Git picks the newest change', 'A merge conflict', 'The merge is cancelled', 'Both lines are kept'], answer: 1,
    explain: { wrong: 'Git cannot decide which version is right, so it stops with a merge conflict. You open the file, pick or combine the lines between the <<<<<<< and >>>>>>> markers, then `git add` and `git commit`.' },
    aside: { en: 'Merge conflict: the two branches just couldn\'t agree.', fil: 'Merge conflict. Mukhang hindi nagkasundo ang dalawang branch.' } },
];
