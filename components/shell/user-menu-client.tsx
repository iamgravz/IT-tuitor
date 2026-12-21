'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChartNoAxesColumn, ChevronsUpDown, LogOut, Settings, User } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { signOut } from '@/lib/auth/client';
import { cn } from '@/lib/utils';

export type UserMenuVariant = 'sidebar' | 'avatar' | 'stats';

type Props = { variant: UserMenuVariant; name: string; email: string; image: string | null; level: number; xp: number; streak: number };

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
}

function UserAvatar({ name, image, className }: { name: string; image: string | null; className?: string }) {
  return (
    <Avatar className={cn('size-7 shrink-0 rounded-md', className)}>
      {image ? <AvatarImage src={image} alt="" /> : null}
      <AvatarFallback className="rounded-md bg-secondary text-[11px] font-medium">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

/** Level, streak and XP as quiet monospace indicators. */
export function StatChips({ level, streak, xp, className }: { level: number; streak: number; xp: number; className?: string }) {
  return (
    <div className={cn('flex items-center gap-3 font-mono text-xs text-muted-foreground', className)} aria-label="Your stats">
      <span title="Level">Lv {level}</span>
      <span title="Current streak">🔥 {streak}<span className="sr-only"> day streak</span></span>
      <span title="Total XP">{xp.toLocaleString()} XP</span>
    </div>
  );
}

export function UserMenuClient({ variant, ...p }: Props) {
  const router = useRouter();

  if (variant === 'stats') return <StatChips level={p.level} streak={p.streak} xp={p.xp} className="hidden md:flex" />;

  async function logOut() {
    await signOut();
    toast('Logged out. See you next commit.');
    router.push('/login');
    router.refresh();
  }

  const menu = (
    <DropdownMenuContent align={variant === 'sidebar' ? 'start' : 'end'} side={variant === 'sidebar' ? 'top' : 'bottom'} className="w-60">
      <DropdownMenuLabel className="font-normal">
        <div className="text-sm font-medium">{p.name}</div>
        <div className="truncate text-xs text-muted-foreground">{p.email}</div>
        <StatChips level={p.level} streak={p.streak} xp={p.xp} className="mt-2" />
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild><Link href="/profile"><User /> Profile</Link></DropdownMenuItem>
      <DropdownMenuItem asChild><Link href="/progress"><ChartNoAxesColumn /> Progress</Link></DropdownMenuItem>
      <DropdownMenuItem asChild><Link href="/profile#settings"><Settings /> Settings</Link></DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={logOut}><LogOut /> Log out</DropdownMenuItem>
    </DropdownMenuContent>
  );

  if (variant === 'avatar') {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger className="rounded-md lg:hidden" aria-label={`Account menu for ${p.name}`}>
          <span aria-hidden="true"><UserAvatar name={p.name} image={p.image} /></span>
        </DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex w-full items-center gap-2.5 rounded-md p-1.5 text-left hover:bg-sidebar-accent collapsed:justify-center"
      >
        <span aria-hidden="true"><UserAvatar name={p.name} image={p.image} /></span>
        <span className="min-w-0 flex-1 collapsed:sr-only">
          <span className="sr-only">Account menu: </span>
          <span className="block truncate text-[13px] font-medium">{p.name}</span>
          <span className="block font-mono text-[11px] text-muted-foreground">Lv {p.level} · 🔥 {p.streak}</span>
        </span>
        <ChevronsUpDown className="size-3.5 text-muted-foreground collapsed:hidden" aria-hidden="true" />
      </DropdownMenuTrigger>
      {menu}
    </DropdownMenu>
  );
}
