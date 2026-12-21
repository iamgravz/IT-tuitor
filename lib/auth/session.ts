import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './server';

// The Data Access Layer for identity. Every page, Server Action and Route Handler that needs the user calls
// one of these, so authorization is checked on the server, close to the data, never only in the UI.

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: 'STUDENT' | 'ADMIN';
};

/** The signed-in user, or null. Cached for the length of one request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = session.user as typeof session.user & { role?: string };
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image ?? null,
    role: u.role === 'ADMIN' ? 'ADMIN' : 'STUDENT',
  };
});

/** The signed-in user; anyone else is sent to the login page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

/** An admin; a student is sent to the dashboard, a visitor to the login page. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== 'ADMIN') redirect('/dashboard');
  return user;
}

/** For Route Handlers and actions that answer with an error instead of redirecting. */
export class AuthError extends Error {
  constructor(public status: 401 | 403) {
    super(status === 401 ? 'Not signed in.' : 'Not allowed.');
  }
}

export async function userOrThrow(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError(401);
  return user;
}

export async function adminOrThrow(): Promise<CurrentUser> {
  const user = await userOrThrow();
  if (user.role !== 'ADMIN') throw new AuthError(403);
  return user;
}
