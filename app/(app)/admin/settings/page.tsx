import { Suspense } from 'react';
import { PublishSwitch, SettingSwitch, ToneSelect } from '@/components/admin/controls';
import { Panel } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { features } from '@/lib/env';
import { requireAdmin } from '@/lib/auth/session';
import { getSettings, publishables } from '@/services/admin';

export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await requireAdmin();
  const [s, pub] = await Promise.all([getSettings(), publishables()]);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel title="NEXA">
        <ul className="divide-y divide-border text-[13px]">
          <li className="flex items-center gap-4 px-4 py-3">
            <div className="flex-1">
              <div className="font-medium">AI answers</div>
              <div className="text-muted-foreground">{features.claude ? 'Uses the Claude API. Off: the offline tutor answers from lessons.' : 'No ANTHROPIC_API_KEY on the server, so the offline tutor answers either way.'}</div>
            </div>
            <SettingSwitch setting="nexa.aiEnabled" value={s['nexa.aiEnabled'] !== false} label="AI answers" />
          </li>
          <li className="flex items-center gap-4 px-4 py-3">
            <div className="flex-1">
              <div className="font-medium">Humor</div>
              <div className="text-muted-foreground">Off: NEXA speaks in Professional mode for everyone, whatever their setting.</div>
            </div>
            <SettingSwitch setting="nexa.humorEnabled" value={s['nexa.humorEnabled'] !== false} label="Humor" />
          </li>
          <li className="flex items-center gap-4 px-4 py-3">
            <div className="flex-1">
              <div className="font-medium">Default humor mode</div>
              <div className="text-muted-foreground">For new students. Each student can change theirs in Profile.</div>
            </div>
            <ToneSelect value={String(s['nexa.defaultTone'])} />
          </li>
        </ul>
      </Panel>
      <Panel title="Published content">
        {(['quiz', 'exam', 'challenge'] as const).map((kind) => (
          <div key={kind} className="border-b border-border last:border-0">
            <div className="eyebrow px-4 pb-1 pt-3">{kind === 'quiz' ? 'quizzes' : kind === 'exam' ? 'exams' : 'challenges'}</div>
            <ul>
              {pub[kind].map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-1.5 text-[13px]">
                  <span className="flex-1 truncate">{p.title}</span>
                  <PublishSwitch kind={kind} id={p.id} value={p.published} title={p.title} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Panel>
    </div>
  );
}
