'use client';

import { useEffect, useState } from 'react';
import { Globe, Laptop, Server } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { SimButton } from './git-flow';

type Path = 'ok' | 'notfound';
const STEPS: Record<Path, { from: 'client' | 'dns' | 'server'; to: 'client' | 'dns' | 'server'; label: string; detail: string }[]> = {
  ok: [
    { from: 'client', to: 'dns', label: 'DNS query', detail: 'Where is example.com?' },
    { from: 'dns', to: 'client', label: 'DNS answer', detail: 'example.com → 93.184.216.34' },
    { from: 'client', to: 'server', label: 'TCP + TLS handshake', detail: 'Connect to port 443 and agree on encryption.' },
    { from: 'client', to: 'server', label: 'GET / HTTP/1.1', detail: 'Host: example.com' },
    { from: 'server', to: 'client', label: '200 OK', detail: 'Content-Type: text/html · <!doctype html>…' },
  ],
  notfound: [
    { from: 'client', to: 'dns', label: 'DNS query', detail: 'Where is example.com?' },
    { from: 'dns', to: 'client', label: 'DNS answer', detail: 'example.com → 93.184.216.34' },
    { from: 'client', to: 'server', label: 'TCP + TLS handshake', detail: 'Connect to port 443 and agree on encryption.' },
    { from: 'client', to: 'server', label: 'GET /missing-page HTTP/1.1', detail: 'Host: example.com' },
    { from: 'server', to: 'client', label: '404 Not Found', detail: 'The server is up, but that path does not exist.' },
  ],
};
const X = { client: 8, dns: 50, server: 92 };

function Node({ id, icon: Icon, label, active }: { id: keyof typeof X; icon: typeof Globe; label: string; active: boolean }) {
  return (
    <div className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1" style={{ left: `${X[id]}%` }}>
      <span className={cn('flex size-10 items-center justify-center rounded-md border bg-card', active ? 'border-primary/60' : 'border-border')}><Icon className="size-4" /></span>
      <span className="font-mono text-[10.5px] text-muted-foreground">{label}</span>
    </div>
  );
}

/** Watch one request travel: DNS, handshake, request, response. */
export function HttpFlowSim() {
  const [path, setPath] = useState<Path>('ok');
  const [i, setI] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const steps = STEPS[path];

  useEffect(() => {
    // Playing stops by itself at the last step.
    if (!playing || i >= steps.length - 1) return;
    const t = setTimeout(() => setI((x) => x + 1), i < 0 ? 100 : 1100);
    return () => clearTimeout(t);
  }, [playing, i, steps.length]);

  const step = i >= 0 ? steps[i] : null;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <SimButton onClick={() => { setPath('ok'); setI(-1); setPlaying(true); }} pressed={path === 'ok'}>▶ GET /</SimButton>
        <SimButton onClick={() => { setPath('notfound'); setI(-1); setPlaying(true); }} pressed={path === 'notfound'}>▶ GET /missing-page</SimButton>
        <SimButton onClick={() => { setPlaying(false); setI((x) => Math.min(steps.length - 1, x + 1)); }} variant="ghost">Step</SimButton>
      </div>
      <div className="relative h-32 rounded-md border border-border bg-background/60" aria-hidden="true">
        <div className="absolute inset-x-[8%] top-1/2 h-px bg-border" />
        <Node id="client" icon={Laptop} label="browser" active={Boolean(step && (step.from === 'client' || step.to === 'client'))} />
        <Node id="dns" icon={Globe} label="DNS" active={Boolean(step && (step.from === 'dns' || step.to === 'dns'))} />
        <Node id="server" icon={Server} label="server" active={Boolean(step && (step.from === 'server' || step.to === 'server'))} />
        {step ? (
          <motion.div key={`${path}-${i}`} initial={{ left: `${X[step.from]}%`, opacity: 0 }} animate={{ left: `${X[step.to]}%`, opacity: 1 }} transition={{ duration: 0.8, ease: 'easeInOut' }}
            className={cn('absolute top-[18%] -translate-x-1/2 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10.5px]',
              step.label.startsWith('404') ? 'border-warning/50 bg-warning/10 text-warning' : step.label.startsWith('200') ? 'border-success/50 bg-success/10 text-success' : 'border-border bg-card')}>
            {step.label}
          </motion.div>
        ) : null}
      </div>
      <ol className="space-y-1 font-mono text-[12px]" aria-live="polite">
        {steps.map((s, n) => (
          <li key={n} className={cn('flex gap-2', n > i && 'opacity-35')}>
            <span className="w-4 text-muted-foreground">{n + 1}.</span>
            <span className="text-foreground">{s.label}</span>
            <span className="truncate text-muted-foreground">{s.detail}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
