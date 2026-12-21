'use client';
import { createAuthClient } from 'better-auth/react';

// Browser-side auth calls (sign in, sign up, sign out, password reset). The server is the authority:
// these only start the flows; pages and actions re-check the session on the server.
export const authClient = createAuthClient();
export const { signIn, signUp, signOut, useSession } = authClient;
