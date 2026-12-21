import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { LoginForm } from '@/components/auth/login-form';
import { Skeleton } from '@/components/ui/skeleton';
import { features } from '@/lib/env';

export const metadata: Metadata = { title: 'Log in' };

export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome back"
      subtitle="Ready to debug something today?"
      footer={<>New here? <Link href="/register" className="text-primary underline underline-offset-2 hover:decoration-2">Create an account</Link></>}
    >
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <LoginForm google={features.google} />
      </Suspense>
    </AuthCard>
  );
}
