import { Circle, CircleCheck, CircleDot } from 'lucide-react';
import type { LessonStatus } from '@/services/learning';

export function StatusIcon({ status, className = 'size-3.5' }: { status: LessonStatus; className?: string }) {
  if (status === 'completed') return <CircleCheck className={`${className} shrink-0 text-success`} aria-label="Completed" />;
  if (status === 'in_progress') return <CircleDot className={`${className} shrink-0 text-info`} aria-label="In progress" />;
  return <Circle className={`${className} shrink-0 text-muted-foreground/50`} aria-label="Not started" />;
}
