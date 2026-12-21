'use client';

import { motion } from 'motion/react';
import { Award } from 'lucide-react';
import { toast } from 'sonner';

type Reward = { awarded: number; newBadges: { name: string; description: string }[] };

/** Quiet XP toast; a small animated toast per new badge. */
export function celebrate(r: Reward, label?: string) {
  if (r.awarded > 0) toast(`+${r.awarded} XP`, { description: label });
  for (const b of r.newBadges) {
    toast.custom(() => (
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }}
        className="flex w-[var(--width,356px)] items-center gap-3 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg"
        role="status"
      >
        <motion.span initial={{ rotate: -20 }} animate={{ rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}
          className="flex size-8 shrink-0 items-center justify-center rounded-md bg-warning/15 text-warning">
          <Award className="size-4" />
        </motion.span>
        <span className="min-w-0">
          <span className="block text-[13px] font-medium">Badge unlocked · {b.name}</span>
          <span className="block text-xs text-muted-foreground">{b.description}</span>
        </span>
      </motion.div>
    ), { duration: 5000 });
  }
}
