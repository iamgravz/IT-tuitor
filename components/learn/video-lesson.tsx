'use client';

import { useRef, useState } from 'react';
import { Check, CirclePlay, X } from 'lucide-react';
import { clock } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { VideoCheckpoint } from '@/lib/db/schema';

function Checkpoint({ cp, onDone }: { cp: VideoCheckpoint; onDone?: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const correct = picked === cp.answer;
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex items-center gap-2 font-mono text-[11px] text-muted-foreground"><CirclePlay className="size-3.5" /> Checkpoint · {clock(cp.at)}</div>
      <p className="text-sm font-medium">{cp.prompt.replace(/`/g, '')}</p>
      <div className="mt-3 grid gap-1.5 sm:grid-cols-2" role="radiogroup" aria-label="Answer">
        {cp.options.map((o, i) => (
          <button key={i} type="button" role="radio" aria-checked={picked === i} disabled={picked !== null && correct}
            onClick={() => { setPicked(i); if (i === cp.answer) onDone?.(); }}
            className={cn('flex items-center gap-2 rounded-md border px-3 py-2 text-left font-mono text-[12.5px]',
              picked === i ? (i === cp.answer ? 'border-success/60 bg-success/10' : 'border-destructive/60 bg-destructive/10') : 'border-border hover:bg-accent/50')}>
            {picked === i ? (i === cp.answer ? <Check className="size-3.5 text-success" /> : <X className="size-3.5 text-destructive" />) : <span className="size-3.5" />}
            {o}
          </button>
        ))}
      </div>
      {picked !== null ? (
        <p className={cn('mt-3 text-[13px]', correct ? 'text-success' : 'text-muted-foreground')} role="status">
          {correct ? `Correct. ${cp.explanation}` : 'Not quite. Try another option. 😅'}
        </p>
      ) : null}
    </div>
  );
}

function youtubeId(url: string): string | null {
  const m = /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  return m ? m[1] : null;
}

/**
 * Video with checkpoints. An mp4 pauses at each checkpoint; a YouTube video shows them below;
 * with no video yet (admin hasn't set one) the checkpoints run as a guided walkthrough.
 */
export function VideoLesson({ title, url, duration, checkpoints }: { title: string; url: string; duration: number; checkpoints: VideoCheckpoint[] }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [due, setDue] = useState<number | null>(null);
  const [cleared, setCleared] = useState<Set<number>>(new Set());
  const yt = url ? youtubeId(url) : null;

  function onTime() {
    const v = ref.current;
    if (!v) return;
    const i = checkpoints.findIndex((c, n) => !cleared.has(n) && v.currentTime >= c.at);
    if (i >= 0 && due === null) { v.pause(); setDue(i); }
  }

  return (
    <section className="not-prose my-8 space-y-3" aria-label={`Video: ${title}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium">{title}</h2>
        <span className="font-mono text-xs text-muted-foreground">{clock(duration)} · {checkpoints.length} checkpoints</span>
      </div>
      {yt ? (
        <div className="aspect-video overflow-hidden rounded-lg border border-border">
          <iframe src={`https://www.youtube-nocookie.com/embed/${yt}`} title={title} className="size-full" allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
        </div>
      ) : url ? (
        <video ref={ref} src={url} controls onTimeUpdate={onTime} className="aspect-video w-full rounded-lg border border-border bg-black" />
      ) : (
        <div className="rounded-lg border border-dashed border-border px-4 py-3 text-[13px] text-muted-foreground">
          No video is attached yet, so here are its checkpoints as a guided walkthrough. (An admin can add the video URL.)
        </div>
      )}
      {url && !yt ? (
        due !== null ? <Checkpoint key={due} cp={checkpoints[due]} onDone={() => { setCleared((s) => new Set(s).add(due)); setTimeout(() => { setDue(null); void ref.current?.play(); }, 1200); }} /> : null
      ) : (
        <div className="space-y-3">{checkpoints.map((c, i) => <Checkpoint key={i} cp={c} />)}</div>
      )}
    </section>
  );
}
