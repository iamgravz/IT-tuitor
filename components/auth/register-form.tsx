'use client';

import Link from 'next/link';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signIn, signUp } from '@/lib/auth/client';
import { fieldErrors, registerSchema } from '@/schemas/auth';
import { FieldError, GoogleIcon } from './auth-card';

const FIELDS = [
  { name: 'name', label: 'Full name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', help: 'At least 8 characters. A passphrase works great.' },
  { name: 'confirm', label: 'Confirm password', type: 'password', autoComplete: 'new-password' },
] as const;

export function RegisterForm({ google }: { google: boolean }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = registerSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setPending(true);
    const { error } = await signUp.email({ name: parsed.data.name, email: parsed.data.email, password: parsed.data.password });
    setPending(false);
    if (error) {
      return setErrors({ form: error.code === 'USER_ALREADY_EXISTS' || error.status === 422 ? 'An account with this email already exists. Try logging in.' : (error.message ?? 'Could not create the account.') });
    }
    toast.success('Account created. Welcome to NEXA! 🚀');
    router.push('/dashboard');
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {google ? (
        <>
          <Button type="button" variant="outline" className="h-11 w-full gap-2" onClick={() => signIn.social({ provider: 'google', callbackURL: '/dashboard' })}>
            <GoogleIcon /> Sign up with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
        </>
      ) : null}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {FIELDS.map((f) => (
          <div key={f.name}>
            <Label htmlFor={f.name}>{f.label}</Label>
            <Input
              id={f.name} name={f.name} type={f.type} autoComplete={f.autoComplete} className="mt-1.5 h-11"
              aria-invalid={!!errors[f.name]}
              aria-describedby={[errors[f.name] ? `${f.name}-error` : '', 'help' in f ? `${f.name}-help` : ''].filter(Boolean).join(' ') || undefined}
            />
            {'help' in f ? <p id={`${f.name}-help`} className="mt-1.5 text-xs text-muted-foreground">{f.help}</p> : null}
            <FieldError id={`${f.name}-error`} message={errors[f.name]} />
          </div>
        ))}
        {errors.form ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{errors.form}</p> : null}
        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {pending ? <><Loader2 className="size-4 animate-spin" /> Creating account…</> : 'Create account'}
        </Button>
      </form>
      <p className="text-center text-xs text-muted-foreground">
        By creating an account you agree to how we handle your data in the{' '}
        <Link href="/privacy" className="text-primary underline underline-offset-2 hover:decoration-2">privacy policy</Link>.
      </p>
    </div>
  );
}
