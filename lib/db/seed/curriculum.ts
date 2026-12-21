// Development seed: the roadmap, subjects, modules and lessons. Real content, written for IT students.
// Lessons are Markdown. `simulation` names an interactive visual shown with the lesson.

export type SeedLesson = {
  slug: string;
  title: string;
  kind?: 'reading' | 'video' | 'interactive';
  simulation?: 'git-flow' | 'git-branch' | 'sql-join' | 'code-flow' | 'http-flow';
  video?: string; // a key into VIDEOS
  xp?: number;
  content: string;
};
export type SeedModule = {
  slug: string;
  title: string;
  summary: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  minutes: number;
  lessons: SeedLesson[];
};
export type SeedSubject = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  accent: string;
  modules: SeedModule[];
};

export const VIDEOS = {
  'git-branching': {
    title: 'Git Branching in 5 Minutes',
    // No video file is bundled. An admin sets the URL; until then the lesson shows the checkpoints as a guided walkthrough.
    url: '',
    durationSeconds: 300,
    checkpoints: [
      {
        at: 90,
        prompt: 'You are on main and run `git switch -c feature/login`. Which branch are you on now?',
        options: ['main', 'feature/login', 'HEAD', 'origin/main'],
        answer: 1,
        explanation: '`git switch -c` creates the branch and moves you onto it in one step.',
      },
      {
        at: 210,
        prompt: 'Two branches changed the same line. What happens when you merge them?',
        options: ['Git keeps the newest change', 'A merge conflict', 'The merge is cancelled', 'Both lines are kept'],
        answer: 1,
        explanation: 'Git cannot choose for you, so it stops and marks the conflict in the file.',
      },
    ],
  },
} as const;

const simple = (slug: string, title: string, summary: string, body: string): SeedModule => ({
  slug, title, summary, difficulty: 'beginner', minutes: 20,
  lessons: [{ slug: `${slug}-overview`, title: `${title}: overview`, content: body }],
});

export const SUBJECTS: SeedSubject[] = [
  {
    slug: 'it-foundations', title: 'IT Foundations', icon: 'Cpu', accent: 'blue',
    description: 'How computers, operating systems and files work: the base every IT skill sits on.',
    modules: [simple('how-computers-work', 'How Computers Work', 'CPU, memory, storage and the operating system.', `
# How computers work

A computer does three things over and over: **input → processing → output**.

| Part | Job | Analogy |
|---|---|---|
| CPU | runs instructions | the cook |
| RAM | holds what is being worked on now | the kitchen counter |
| Storage (SSD/HDD) | keeps files when the power is off | the pantry |
| Operating system | shares the hardware between programs | the kitchen manager |

RAM is fast but forgets everything when the computer turns off. Storage is slower but keeps your files.

## Try it

Open your task manager (Ctrl+Shift+Esc on Windows). Look at CPU, Memory and Disk while you open a browser. That's the kitchen getting busy.
`)],
  },
  {
    slug: 'programming', title: 'Programming', icon: 'Code2', accent: 'cyan',
    description: 'Variables, conditions, loops, functions and debugging, in JavaScript.',
    modules: [
      {
        slug: 'programming-basics', title: 'Programming Basics', difficulty: 'beginner', minutes: 45,
        summary: 'Variables, conditions and loops: how a program makes decisions and repeats work.',
        lessons: [
          {
            slug: 'variables-and-conditions', title: 'Variables and conditions', kind: 'interactive', simulation: 'code-flow', content: `
# Variables and conditions

A **variable** is a named box that holds a value. A **condition** lets the program choose a path.

\`\`\`js
const score = 82;          // a variable
if (score >= 75) {         // a condition
  console.log('Passed');
} else {
  console.log('Try again');
}
\`\`\`

The program reads top to bottom: **input → variable → condition → output**. Step through it in the visualizer below.

## Comparison operators

| Operator | Means |
|---|---|
| \`===\` | equal (value and type) |
| \`!==\` | not equal |
| \`>\` \`<\` \`>=\` \`<=\` | greater / less than |

Use \`===\`, not \`==\`. \`'5' == 5\` is \`true\` in JavaScript, which hides bugs.
` },
          {
            slug: 'loops-and-functions', title: 'Loops and functions', content: `
# Loops and functions

A **loop** repeats work. A **function** packages work so you can reuse it.

\`\`\`js
function sum(numbers) {
  let total = 0;
  for (const n of numbers) {   // runs once per item
    total += n;
  }
  return total;
}

sum([4, 8, 15]); // 27
\`\`\`

## Watch out: empty input

What does \`sum([])\` return? \`0\`, which is right. But an *average* function divides by \`numbers.length\`, and \`0 / 0\` is \`NaN\`. Always ask: **what happens when the input is empty?** You'll meet this bug in the practice challenges.
` },
          {
            slug: 'debugging-basics', title: 'Debugging like a developer', content: `
# Debugging like a developer

Bugs are normal. Debugging is a skill, and it follows steps:

1. **Reproduce** it: find the exact input that fails.
2. **Read the error**: the message and the line number are clues, not insults.
3. **Narrow it down**: \`console.log\` the values just before the failure.
4. **Fix one thing**, then run again.

| Error | Usually means |
|---|---|
| \`ReferenceError: x is not defined\` | a typo, or the variable is out of scope |
| \`TypeError: cannot read properties of undefined\` | something you expected to exist doesn't |
| \`SyntaxError\` | a missing bracket, quote or comma |

In the IDE, ask NEXA **"Debug my code"**. NEXA will point you toward the bug instead of just rewriting your code.
` },
        ],
      },
    ],
  },
  {
    slug: 'web-development', title: 'Web Development', icon: 'Globe', accent: 'violet',
    description: 'HTML, CSS and JavaScript, and how browsers talk to servers.',
    modules: [
      {
        slug: 'how-the-web-works', title: 'How the Web Works', difficulty: 'beginner', minutes: 30,
        summary: 'From typing a URL to seeing a page: DNS, HTTP requests and responses.',
        lessons: [
          {
            slug: 'http-request-lifecycle', title: 'The life of an HTTP request', kind: 'interactive', simulation: 'http-flow', content: `
# The life of an HTTP request

When you open \`https://example.com\`:

1. **DNS** turns the name into an IP address.
2. Your browser opens a connection to that server (with TLS for HTTPS).
3. It sends an **HTTP request**: \`GET / HTTP/1.1\`.
4. The server sends an **HTTP response**: a status code, headers and a body (the HTML).
5. The browser renders the page and requests the CSS, JavaScript and images it mentions.

## Status codes you'll see

| Code | Meaning |
|---|---|
| 200 | OK |
| 301 / 302 / 307 | Redirect |
| 404 | Not found |
| 500 | The server broke |

Play the request in the simulation, then try the "404" path.
` },
          {
            slug: 'html-css-js', title: 'HTML, CSS and JavaScript', content: `
# HTML, CSS and JavaScript

- **HTML** is the structure: headings, paragraphs, forms.
- **CSS** is the look: colors, layout, spacing.
- **JavaScript** is the behavior: what happens when you click.

\`\`\`html
<button id="hello">Say hi</button>
<script>
  document.getElementById('hello')
    .addEventListener('click', () => alert('Hi!'));
</script>
\`\`\`

Use semantic HTML (\`<button>\`, \`<nav>\`, \`<main>\`) so keyboards and screen readers work for free.
` },
        ],
      },
    ],
  },
  {
    slug: 'database', title: 'Database', icon: 'Database', accent: 'emerald',
    description: 'Tables, keys and SQL: storing data and asking it questions.',
    modules: [
      {
        slug: 'sql-fundamentals', title: 'SQL Fundamentals', difficulty: 'beginner', minutes: 50,
        summary: 'SELECT, WHERE, ORDER BY, and joining tables.',
        lessons: [
          {
            slug: 'select-where', title: 'SELECT and WHERE', content: `
# SELECT and WHERE

\`\`\`sql
SELECT name, course
FROM students
WHERE year_level = 2
ORDER BY name;
\`\`\`

- \`SELECT\` picks columns.
- \`FROM\` picks the table.
- \`WHERE\` filters rows.
- \`ORDER BY\` sorts.

\`SELECT *\` returns every column. Fine for exploring, but name the columns in real code so a new column doesn't break your app.

## NULL is not a value

\`WHERE email = NULL\` never matches anything. Use \`WHERE email IS NULL\`.
` },
          {
            slug: 'sql-joins', title: 'JOINs, visualized', kind: 'interactive', simulation: 'sql-join', content: `
# JOINs, visualized

A JOIN combines rows from two tables that share a key.

| JOIN | Returns |
|---|---|
| \`INNER JOIN\` | only rows that match in **both** tables |
| \`LEFT JOIN\` | every row from the left table, plus matches (or NULL) |
| \`RIGHT JOIN\` | every row from the right table, plus matches (or NULL) |
| \`FULL JOIN\` | every row from both, matched where possible |

\`\`\`sql
SELECT s.name, e.subject
FROM students s
LEFT JOIN enrollments e ON e.student_id = s.id;
\`\`\`

Pick each JOIN in the visualizer and watch which rows survive.
` },
        ],
      },
    ],
  },
  {
    slug: 'git-github', title: 'Git & GitHub', icon: 'GitBranch', accent: 'cyan',
    description: 'Version control from your first commit to pull requests and CI/CD.',
    modules: [
      {
        slug: 'git-basics', title: 'Git Basics', difficulty: 'beginner', minutes: 40,
        summary: 'Repositories, the working directory, the staging area and commits.',
        lessons: [
          {
            slug: 'what-is-git', title: 'What is Git?', content: `
# What is Git?

Git is a **version control system**: it records snapshots of your project so you can go back, compare, and work with others without overwriting each other.

Without Git: \`thesis_final.docx\`, \`thesis_final2.docx\`, \`thesis_FINAL_talaga.docx\`. 😅
With Git: one folder, and a history of every change, who made it and why.

- **Git** runs on your computer.
- **GitHub** is a website that hosts Git repositories so teams can share them.
` },
          {
            slug: 'repositories', title: 'Repositories', content: `
# Repositories

A **repository** (repo) is a project folder that Git tracks. Git keeps its history in a hidden \`.git\` folder inside it.

\`\`\`bash
mkdir my-project && cd my-project
git init          # this folder is now a repository
git status        # what changed?
\`\`\`

Or copy an existing one:

\`\`\`bash
git clone https://github.com/user/project.git
\`\`\`
` },
          {
            slug: 'staging-area', title: 'Working directory and the staging area', kind: 'interactive', simulation: 'git-flow', content: `
# Working directory and the staging area

Git has three places your changes move through:

1. **Working directory**: the files you are editing.
2. **Staging area**: changes you have chosen for the next commit.
3. **Local repository**: commits, saved in \`.git\`.

\`\`\`bash
git add index.html        # working directory → staging area
git commit -m "Add page"  # staging area → local repository
git push                  # local repository → GitHub
\`\`\`

Remember: **Edit → Add → Commit → Push.**

Why stage at all? So one commit holds one idea. You changed three files but only two belong to the fix? Stage those two.

Try it in the simulation: click each command and watch the files move.
` },
          {
            slug: 'commits', title: 'Commits', content: `
# Commits

A **commit** is a snapshot of the staged changes, with a message and an ID (a hash like \`a1b2c3d\`).

\`\`\`bash
git commit -m "Fix average when the list is empty"
git log --oneline
\`\`\`

## Good commit messages

- Say **what changed and why**, not "update" or "asdf".
- One idea per commit.

Bad: \`fixed stuff\`
Good: \`Login shows an error instead of a blank page when the password is wrong\`
` },
        ],
      },
      {
        slug: 'git-branching', title: 'Git Branching', difficulty: 'intermediate', minutes: 45,
        summary: 'Branches, switching, merging and resolving merge conflicts.',
        lessons: [
          {
            slug: 'branches', title: 'Branches', kind: 'video', video: 'git-branching', content: `
# Branches

A **branch** is a separate line of work. \`main\` holds the working version; you build a feature on its own branch so a half-done feature never breaks \`main\`.

\`\`\`bash
git branch                    # list branches
git switch -c feature/login   # create and move to a new branch
\`\`\`

A branch is just a pointer to a commit. Creating one is instant and cheap, so make them often.
` },
          {
            slug: 'switching-branches', title: 'Checkout and switch', kind: 'interactive', simulation: 'git-branch', content: `
# Checkout and switch

\`\`\`bash
git switch main               # move to an existing branch
git switch -c bugfix/navbar   # create one and move to it
\`\`\`

\`git checkout\` does the same jobs (and more), which is why newer Git added the clearer \`git switch\` and \`git restore\`.

**HEAD** is Git's "you are here" marker: the branch you're on.

Use the branch simulator to create a branch, commit on it, and switch back.
` },
          {
            slug: 'merging', title: 'Merging', content: `
# Merging

When the feature is done, bring it into \`main\`:

\`\`\`bash
git switch main
git merge feature/login
\`\`\`

- **Fast-forward**: \`main\` had no new commits, so Git just moves the pointer.
- **Merge commit**: both branches moved on, so Git creates a commit with two parents.
` },
          {
            slug: 'merge-conflicts', title: 'Merge conflicts', content: `
# Merge conflicts

A conflict happens when two branches change **the same lines** of the same file. Git can't choose, so it asks you.

\`\`\`text
<<<<<<< HEAD
<h1>Welcome</h1>
=======
<h1>Welcome, student!</h1>
>>>>>>> feature/greeting
\`\`\`

To resolve it:

1. Edit the file: keep one version, or combine them, and delete the markers.
2. \`git add index.html\`
3. \`git commit\`

A conflict isn't an error. It's Git being careful with your work. 😌
` },
        ],
      },
      {
        slug: 'remote-collaboration', title: 'Remotes and Collaboration', difficulty: 'intermediate', minutes: 40,
        summary: 'Remote repositories, push and pull, pull requests and code review.',
        lessons: [
          {
            slug: 'push-and-pull', title: 'Remotes: push and pull', content: `
# Remotes: push and pull

A **remote** is a copy of the repository somewhere else, usually GitHub. It's named \`origin\` by default.

\`\`\`bash
git remote -v           # where is origin?
git push origin main    # send your commits up
git pull                # bring teammates' commits down (fetch + merge)
\`\`\`

\`git fetch\` downloads without merging, so you can look before you combine.

Committed but not pushed? Your work is only on your laptop. Push before you close it.
` },
          {
            slug: 'pull-requests', title: 'Pull requests and code review', content: `
# Pull requests and code review

A **pull request** (PR) asks to merge one branch into another on GitHub. It's where the team reviews the change before it lands.

1. Push your branch: \`git push -u origin feature/login\`
2. Open a PR on GitHub, describe what and why.
3. Teammates review: comments, suggestions, approval.
4. Merge when it's approved and the checks pass.

Good reviews are about the code, never the person: "This crashes on an empty list" beats "you forgot again".
` },
          {
            slug: 'ci-cd', title: 'CI/CD', content: `
# CI/CD

- **Continuous Integration**: every push runs the tests automatically (GitHub Actions, for example).
- **Continuous Delivery/Deployment**: code that passes is released automatically.

\`\`\`yaml
on: push
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: npm ci && npm test
\`\`\`

A red ❌ on a PR means a check failed. Open it, read the log, fix, push again.
` },
        ],
      },
    ],
  },
  {
    slug: 'networking', title: 'Networking', icon: 'Network', accent: 'blue',
    description: 'IP addresses, DNS, ports and how data gets from here to there.',
    modules: [
      {
        slug: 'networking-basics', title: 'Networking Basics', difficulty: 'beginner', minutes: 35,
        summary: 'IP addresses, DNS, ports and protocols.',
        lessons: [
          {
            slug: 'ip-and-dns', title: 'IP addresses and DNS', content: `
# IP addresses and DNS

Every device on a network has an **IP address** (\`192.168.1.10\`, or IPv6 like \`2001:db8::1\`).

People remember names, computers use numbers. **DNS** (Domain Name System) translates \`github.com\` into an IP address.

\`\`\`bash
nslookup github.com
ping github.com
\`\`\`

Ping successful? At least may communication tayo. 😂
` },
          {
            slug: 'ports-and-protocols', title: 'Ports and protocols', content: `
# Ports and protocols

An IP address finds the computer; a **port** finds the program on it.

| Port | Protocol | Used for |
|---|---|---|
| 22 | SSH | remote terminal |
| 53 | DNS | name lookups |
| 80 | HTTP | web (unencrypted) |
| 443 | HTTPS | web (encrypted) |
| 3306 | MySQL | database |
| 5432 | PostgreSQL | database |

**TCP** guarantees delivery and order (web pages, email). **UDP** is faster with no guarantees (video calls, games, DNS).
` },
        ],
      },
    ],
  },
  {
    slug: 'cybersecurity', title: 'Cybersecurity', icon: 'ShieldCheck', accent: 'rose',
    description: 'Passwords, authentication, common attacks and how to defend against them.',
    modules: [
      {
        slug: 'security-basics', title: 'Security Basics', difficulty: 'beginner', minutes: 35,
        summary: 'Hashing passwords, authentication vs authorization, SQL injection.',
        lessons: [
          {
            slug: 'passwords-and-hashing', title: 'Passwords and hashing', content: `
# Passwords and hashing

Never store passwords as plain text. Store a **hash**: a one-way fingerprint.

- Use a slow, salted algorithm: **bcrypt, scrypt or Argon2**.
- Never MD5 or SHA-1 for passwords: they're far too fast to brute-force.
- A **salt** makes two identical passwords hash differently.

\`Password123\`? Please. 😭 Length beats complexity: a passphrase like \`kape-at-pandesal-tuwing-umaga\` is stronger and easier to remember.
` },
          {
            slug: 'authn-vs-authz', title: 'Authentication vs authorization', content: `
# Authentication vs authorization

- **Authentication**: *who are you?* (login)
- **Authorization**: *what are you allowed to do?* (roles, permissions)

Always check authorization **on the server**. Hiding the Admin button in the UI doesn't stop someone from calling the admin API directly.
` },
          {
            slug: 'sql-injection', title: 'SQL injection', content: `
# SQL injection

Building SQL by gluing strings together lets an attacker write SQL for you:

\`\`\`js
// ❌ Never
db.query("SELECT * FROM users WHERE email = '" + email + "'");
\`\`\`

If \`email\` is \`' OR '1'='1\`, the query returns every user.

\`\`\`js
// ✅ Parameterized query: the value is data, never code
db.query('SELECT * FROM users WHERE email = $1', [email]);
\`\`\`
` },
        ],
      },
    ],
  },
  {
    slug: 'systems-analysis', title: 'Systems Analysis', icon: 'Workflow', accent: 'amber',
    description: 'Requirements, use cases and diagrams: understanding a system before building it.',
    modules: [simple('requirements-analysis', 'Requirements Analysis', 'Functional and non-functional requirements, use cases.', `
# Requirements analysis

Before writing code, find out **what the system must do**.

- **Functional requirements**: what it does. "A student can submit a quiz."
- **Non-functional requirements**: how well. "Pages load in under 2 seconds on a phone."

A **use case** describes one goal from the user's side: actor, steps, and what happens when something goes wrong.
`)],
  },
  {
    slug: 'software-engineering', title: 'Software Engineering', icon: 'Boxes', accent: 'violet',
    description: 'SDLC, Agile, testing and writing code other people can work with.',
    modules: [simple('sdlc-and-agile', 'SDLC and Agile', 'How teams plan, build, test and ship software.', `
# SDLC and Agile

The **Software Development Life Cycle**: plan → analyze → design → build → test → deploy → maintain.

**Agile** runs that cycle in short sprints (1 to 4 weeks), shipping something usable each time and adjusting from feedback. **Scrum** is a popular Agile framework: product backlog, sprint planning, daily stand-up, review, retrospective.
`)],
  },
  {
    slug: 'cloud', title: 'Cloud', icon: 'Cloud', accent: 'cyan',
    description: 'IaaS, PaaS, SaaS and deploying applications to the cloud.',
    modules: [simple('cloud-basics', 'Cloud Basics', 'Service models and where your app actually runs.', `
# Cloud basics

| Model | You manage | Example |
|---|---|---|
| IaaS | OS, runtime, app | a virtual machine |
| PaaS | just the app | Vercel, Render |
| SaaS | nothing, you just use it | Gmail, GitHub |

"The cloud" is someone else's computers, rented by the hour, managed at scale.
`)],
  },
  {
    slug: 'devops', title: 'DevOps', icon: 'Infinity', accent: 'emerald',
    description: 'Automation, CI/CD pipelines, containers and monitoring.',
    modules: [simple('devops-basics', 'DevOps Basics', 'Pipelines, containers and observability.', `
# DevOps basics

DevOps joins development and operations: **automate** the path from commit to production, and **measure** what happens there.

- **CI/CD pipeline**: test and deploy on every push.
- **Containers** (Docker): package the app with everything it needs, so "works on my machine" works everywhere.
- **Monitoring**: logs, metrics and alerts tell you about problems before users do.
`)],
  },
  {
    slug: 'ai-ml', title: 'AI / ML', icon: 'BrainCircuit', accent: 'violet',
    description: 'What machine learning is, how models learn, and using AI responsibly.',
    modules: [simple('ai-basics', 'AI Basics', 'Models, training data and responsible use.', `
# AI basics

**Machine learning** finds patterns in data instead of following hand-written rules.

1. Collect **training data**.
2. **Train** a model to predict from it.
3. **Evaluate** on data it has never seen.

A model is only as good as its data: biased data makes biased predictions. Use AI as a study partner, and check its answers, like you would a classmate's.
`)],
  },
];

export const ROADMAP = {
  slug: 'it-student-roadmap',
  title: 'IT Student Roadmap',
  description: 'From IT foundations to DevOps and AI: the path most IT programs follow.',
  subjects: [
    'it-foundations', 'programming', 'web-development', 'database', 'git-github', 'networking',
    'cybersecurity', 'systems-analysis', 'software-engineering', 'cloud', 'devops', 'ai-ml',
  ],
};
