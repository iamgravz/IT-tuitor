'use client';

import { Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/components/shell/workspace';

/** Opens NEXA beside the page with a question already asked. */
export function AskNexaButton({ prompt, label = 'Ask NEXA', variant = 'ghost', size = 'sm', className }: {
  prompt: string; label?: string; variant?: 'ghost' | 'outline' | 'secondary'; size?: 'sm' | 'default'; className?: string;
}) {
  const { askNexa } = useWorkspace();
  return (
    <Button type="button" variant={variant} size={size} className={className} onClick={() => askNexa(prompt)}>
      <Bot /> {label}
    </Button>
  );
}
