// Development seed: the digital IT library. Short original study modules, organised in sections.

type Book = {
  slug: string; title: string; author: string; description: string; subject: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced'; minutes: number;
  sections: Array<{ title: string; content: string }>;
};

export const BOOKS: Book[] = [
  {
    slug: 'git-pocket-guide', title: 'Git Pocket Guide for Students', author: 'NEXA Study Team', subject: 'git-github',
    difficulty: 'beginner', minutes: 25,
    description: 'The everyday Git commands, the mental model behind them, and how to get out of trouble.',
    sections: [
      { title: 'The mental model', content: `Git tracks **snapshots**, not differences. Every commit is a full picture of your project at one moment, linked to the commit before it.

Three places matter:

1. **Working directory**: what you see in your editor.
2. **Staging area**: what will go into the next snapshot.
3. **Repository**: every snapshot so far.

Once this clicks, every command is just "move changes from one place to another".` },
      { title: 'Daily commands', content: `| Command | What it does |
|---|---|
| \`git status\` | what changed? |
| \`git add <file>\` | stage a change |
| \`git commit -m "msg"\` | save the staged snapshot |
| \`git log --oneline\` | show history |
| \`git switch -c <branch>\` | start a new branch |
| \`git push\` / \`git pull\` | sync with GitHub |` },
      { title: 'Getting out of trouble', content: `- **Unstage a file**: \`git restore --staged <file>\`
- **Throw away edits to a file**: \`git restore <file>\` (careful: they're gone)
- **Fix the last commit message**: \`git commit --amend -m "Better message"\` (only before pushing)
- **Undo a pushed commit safely**: \`git revert <hash>\` makes a new commit that undoes it

Avoid \`git push --force\` on shared branches: it rewrites history your teammates already have.` },
    ],
  },
  {
    slug: 'sql-for-beginners', title: 'SQL for Beginners', author: 'NEXA Study Team', subject: 'database',
    difficulty: 'beginner', minutes: 30,
    description: 'Query, filter, sort and join, with examples from a school database.',
    sections: [
      { title: 'Tables and keys', content: `A **table** holds rows of one kind of thing: students, subjects, enrollments.

- A **primary key** identifies each row uniquely.
- A **foreign key** points to a row in another table: \`enrollments.student_id → students.id\`.

Keys are how a database keeps data consistent: you can't enroll a student who doesn't exist.` },
      { title: 'Asking questions', content: `\`\`\`sql
SELECT name, year_level
FROM students
WHERE year_level >= 2
ORDER BY name
LIMIT 10;
\`\`\`

Read it in this order: **FROM** (which table) → **WHERE** (which rows) → **SELECT** (which columns) → **ORDER BY** → **LIMIT**.` },
      { title: 'Counting and grouping', content: `\`\`\`sql
SELECT course, COUNT(*) AS students
FROM students
GROUP BY course
HAVING COUNT(*) > 30;
\`\`\`

\`WHERE\` filters rows **before** grouping; \`HAVING\` filters groups **after**.` },
    ],
  },
  {
    slug: 'networking-essentials', title: 'Networking Essentials', author: 'NEXA Study Team', subject: 'networking',
    difficulty: 'beginner', minutes: 25,
    description: 'IP, DNS, ports and the OSI model without the headache.',
    sections: [
      { title: 'The OSI model in plain words', content: `| Layer | Job | Example |
|---|---|---|
| 7 Application | what the user's app speaks | HTTP, DNS |
| 4 Transport | reliable or fast delivery | TCP, UDP |
| 3 Network | finding the path between networks | IP, routers |
| 2 Data link | getting frames across one network | Ethernet, Wi-Fi, switches |
| 1 Physical | the actual signals | cables, radio |

When something breaks, troubleshoot from the bottom up: cable → Wi-Fi → IP → DNS → app.` },
      { title: 'Private and public IPs', content: `Your laptop's \`192.168.x.x\` address is **private**: it only works inside your home network. Your router has one **public** IP and translates between them (NAT).

Private ranges: \`10.0.0.0/8\`, \`172.16.0.0/12\`, \`192.168.0.0/16\`.` },
    ],
  },
  {
    slug: 'secure-coding-basics', title: 'Secure Coding Basics', author: 'NEXA Study Team', subject: 'cybersecurity',
    difficulty: 'intermediate', minutes: 30,
    description: 'The habits that stop the most common vulnerabilities in student and real-world projects.',
    sections: [
      { title: 'Never trust input', content: `Everything from the user can be crafted by an attacker: form fields, URLs, headers, cookies, uploaded files.

- **Validate** on the server (types, lengths, formats).
- **Parameterize** SQL queries.
- **Escape** output in HTML so input can't become a script (XSS).` },
      { title: 'Secrets stay out of code', content: `API keys, database passwords and OAuth secrets go in **environment variables**, never in the repository.

If a secret is ever committed, consider it leaked: **rotate it**, even after deleting the commit. Git history and forks remember.` },
    ],
  },
  {
    slug: 'js-fundamentals-notes', title: 'JavaScript Fundamentals Notes', author: 'NEXA Study Team', subject: 'programming',
    difficulty: 'beginner', minutes: 35,
    description: 'Values, functions, arrays and objects: the JavaScript you use every day.',
    sections: [
      { title: 'Values and types', content: `JavaScript has a few primitive types: \`string\`, \`number\`, \`boolean\`, \`null\`, \`undefined\`, \`bigint\`, \`symbol\`. Everything else is an **object** (arrays and functions included).

\`typeof\` tells you the type: \`typeof 42 === 'number'\`.` },
      { title: 'Arrays you will use daily', content: `\`\`\`js
const scores = [80, 92, 67];
scores.map((s) => s + 5);        // [85, 97, 72]
scores.filter((s) => s >= 75);   // [80, 92]
scores.reduce((a, s) => a + s, 0); // 239
\`\`\`

\`map\` transforms, \`filter\` keeps some, \`reduce\` combines into one value.` },
    ],
  },
  {
    slug: 'systems-analysis-primer', title: 'Systems Analysis Primer', author: 'NEXA Study Team', subject: 'systems-analysis',
    difficulty: 'beginner', minutes: 20,
    description: 'Requirements, use cases and DFDs for your capstone and beyond.',
    sections: [
      { title: 'Use cases', content: `A use case: **actor** (who), **goal** (what they want), **main flow** (steps), **alternate flows** (what if it fails).

Example: *Student submits a quiz.* Alternate flow: the timer runs out → the quiz is submitted automatically.` },
      { title: 'Data flow diagrams', content: `A DFD shows how data moves: **external entities** (squares), **processes** (circles), **data stores** (open rectangles) and **data flows** (arrows).

Level 0 (context diagram) shows the whole system as one process; lower levels break it down.` },
    ],
  },
];
