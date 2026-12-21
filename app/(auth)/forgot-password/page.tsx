import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { ForgotPasswordForm } from '@/components/auth/password-forms';
import { env } from '@/lib/env';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="It happens to the best of us. Enter your email and we'll send a reset link."
      footer={<Link href="/login" className="text-primary underline underline-offset-2 hover:decoration-2">Back to login</Link>}
    >
      <ForgotPasswordForm emailConfigured={env.NODE_ENV === 'production'} />
    </AuthCard>
  );
}
