'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signIn } from '@/lib/auth/client';
import { fieldErrors, loginSchema } from '@/schemas/auth';
import { FieldError, GoogleIcon } from './auth-card';

/** Only same-site paths, so a crafted ?next= cannot send the student to another site. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

export function LoginForm({ google }: { google: boolean }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const parsed = loginSchema.safeParse(data);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setPending(true);
    const { error } = await signIn.email({ email: parsed.data.email, password: parsed.data.password });
    setPending(false);
    if (error) {
      // The same message whether the email or the password is wrong, so accounts can't be discovered.
      return setErrors({ form: error.status === 429 ? 'Too many tries. Wait a minute, then try again.' : 'Wrong email or password.' });
    }
    router.push(next);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {google ? (
        <>
          <Button type="button" variant="outline" className="h-11 w-full gap-2" onClick={() => signIn.social({ provider: 'google', callbackURL: next })}>
            <GoogleIcon /> Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
        </>
      ) : null}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" className="mt-1.5 h-11" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />
          <FieldError id="email-error" message={errors.email} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className="text-xs text-primary underline underline-offset-2 hover:decoration-2">Forgot password?</Link>
          </div>
          <Input id="password" name="password" type="password" autoComplete="current-password" className="mt-1.5 h-11" aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-error' : undefined} />
          <FieldError id="password-error" message={errors.password} />
        </div>
        {errors.form ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{errors.form}</p> : null}
        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {pending ? <><Loader2 className="size-4 animate-spin" /> Logging in…</> : 'Log in'}
        </Button>
      </form>
    </div>
  );
}
