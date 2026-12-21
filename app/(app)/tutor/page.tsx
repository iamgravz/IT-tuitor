import type { Metadata } from 'next';
import { TutorWorkspace } from '@/components/nexa/tutor-workspace';

export const metadata: Metadata = { title: 'NEXA' };

export default function TutorPage() {
  return <TutorWorkspace />;
}
