import type { Metadata } from 'next';
import { IdeWorkspace } from '@/components/ide/ide-workspace';

export const metadata: Metadata = { title: 'IDE' };

export default function IdePage() {
  return <IdeWorkspace />;
}
