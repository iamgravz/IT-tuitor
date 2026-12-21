'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authClient } from '@/lib/auth/client';
import { fieldErrors, forgotSchema, resetSchema } from '@/schemas/auth';
import { FieldError } from './auth-card';

export function ForgotPasswordForm({ emailConfigured }: { emailConfigured: boolean }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = forgotSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setPending(true);
    await authClient.requestPasswordReset({ email: parsed.data.email, redirectTo: '/reset-password' });
    setPending(false);
    // Always the same answer, so the form can't be used to find out who has an account.
    setSent(true);
  }

  if (sent) {
    return (
      <div className="space-y-3 text-sm" role="status">
        <MailCheck className="size-8 text-success" aria-hidden="true" />
        <p>If an account exists for that email, a reset link is on its way.</p>
        {!emailConfigured ? (
          <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-warning">
            Development mode: no email service is set up, so the link is printed in the server log instead.
          </p>
        ) : null}
        <Link href="/login" className="inline-block text-primary underline underline-offset-2 hover:decoration-2">Back to login</Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" className="mt-1.5 h-11" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />
        <FieldError id="email-error" message={errors.email} />
      </div>
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending ? <><Loader2 className="size-4 animate-spin" /> Sending…</> : 'Send reset link'}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  if (!token || params.get('error')) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-destructive" role="alert">This reset link is invalid or has expired.</p>
        <Link href="/forgot-password" className="text-primary underline underline-offset-2 hover:decoration-2">Request a new link</Link>
      </div>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = resetSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: parsed.data.password, token: token! });
    setPending(false);
    if (error) return setErrors({ form: 'This reset link is invalid or has expired. Request a new one.' });
    toast.success('Password changed. Log in with your new password.');
    router.push('/login');
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {(['password', 'confirm'] as const).map((name) => (
        <div key={name}>
          <Label htmlFor={name}>{name === 'password' ? 'New password' : 'Confirm new password'}</Label>
          <Input id={name} name={name} type="password" autoComplete="new-password" className="mt-1.5 h-11" aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} />
          <FieldError id={`${name}-error`} message={errors[name]} />
        </div>
      ))}
      {errors.form ? <p className="text-sm text-destructive" role="alert">{errors.form}</p> : null}
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending ? <><Loader2 className="size-4 animate-spin" /> Saving…</> : 'Set new password'}
      </Button>
    </form>
  );
}
