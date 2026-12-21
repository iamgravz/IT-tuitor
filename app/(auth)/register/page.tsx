import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { RegisterForm } from '@/components/auth/register-form';
import { features } from '@/lib/env';

export const metadata: Metadata = { title: 'Create account' };

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create your account"
      subtitle="Your first commit to becoming a better IT student."
      footer={<>Already have an account? <Link href="/login" className="text-primary underline underline-offset-2 hover:decoration-2">Log in</Link></>}
    >
      <RegisterForm google={features.google} />
    </AuthCard>
  );
}
