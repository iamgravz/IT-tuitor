import type { Metadata } from 'next';
import { Brand } from '@/components/brand';

export const metadata: Metadata = { title: 'Privacy policy · IT Tuitor' };

const UPDATED = 'December 21, 2026';

export default function PrivacyPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-12 w-full max-w-3xl items-center px-5">
        <Brand href="/" />
      </header>
      <main id="main" className="prose-nexa mx-auto w-full max-w-3xl flex-1 px-5 py-10 text-[15px] leading-relaxed">
        <h1>Privacy policy</h1>
        <p className="text-muted-foreground">Last updated {UPDATED}</p>

        <p>
          IT Tuitor is a learning platform for IT students. This page explains what we keep about you, why, and who
          else handles it.
        </p>

        <h2>What we keep</h2>
        <ul>
          <li><strong>Your account:</strong> name, email address and a hashed password. If you sign in with Google, we receive your name, email address and profile photo from Google, and nothing else.</li>
          <li><strong>Your learning:</strong> lessons opened, quiz and exam answers and scores, challenge results, XP, badges and streaks.</li>
          <li><strong>What you write:</strong> files in the IDE, notes, highlights and bookmarks in the library, and your conversations with NEXA, the AI tutor.</li>
          <li><strong>Settings:</strong> your preferred language and tutor tone.</li>
        </ul>
        <p>We use one cookie, to keep you signed in. There are no advertising or tracking cookies.</p>

        <h2>Why</h2>
        <p>
          Only to run the platform for you: to sign you in, save your work and progress, grade quizzes and exams, and
          let NEXA answer in context. We do not sell your data or use it for advertising.
        </p>

        <h2>Who else handles it</h2>
        <ul>
          <li><strong>Vercel</strong> hosts the website.</li>
          <li><strong>Neon</strong> hosts the database.</li>
          <li><strong>Google</strong>, only if you choose to sign in with Google.</li>
          <li><strong>Anthropic</strong>, only if the AI tutor is connected to Claude: your question and the lesson or code it is about are sent to answer it. Without that connection, NEXA answers from the lessons on our own server.</li>
        </ul>

        <h2>Who can see it</h2>
        <p>
          You see your own data. Administrators of the platform can see account details and learning progress to manage
          the platform. Your code is run in your own browser, not on our servers.
        </p>

        <h2>Keeping and deleting</h2>
        <p>
          We keep your data while your account exists. To have your account and everything in it deleted, ask an
          administrator of IT Tuitor.
        </p>

        <h2>Changes</h2>
        <p>If this policy changes, the date at the top changes with it.</p>
      </main>
    </div>
  );
}
