'use client';

import { useEffect, ReactNode } from 'react';
import { useAuth } from '@/components/auth-provider';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import {
  LayoutDashboard, Package, ArrowLeftRight, Wrench, Gauge, Trash2, Warehouse,
  FileBarChart, ScrollText, Users, Bell, Search, Sun, Moon, LogOut, Loader2, QrCode, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ROLE_LABELS } from '@/lib/constants';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/inventory', label: 'Inventory', icon: Package },
  { href: '/check-in-out', label: 'Check In / Out', icon: QrCode },
  { href: '/transfers', label: 'Transfers', icon: ArrowLeftRight },
  { href: '/scrap', label: 'Scrap', icon: Trash2 },
  { href: '/warehouse-map', label: 'Warehouse Map', icon: Warehouse },
  { href: '/reports', label: 'Reports', icon: FileBarChart },
  { href: '/audit-trail', label: 'Audit Trail', icon: ScrollText },
  { href: '/users', label: 'User Permissions', icon: Users },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, profile, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

  if (loading || !user || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-60 shrink-0 bg-[#1F1F1F] text-zinc-300 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 px-5 h-16 border-b border-white/10">
          <div className="bg-[#E31837] rounded-lg p-1.5">
            <Wrench className="h-5 w-5 text-white" />
          </div>
          <div className="leading-tight">
            <p className="text-white font-bold text-sm tracking-wide">MILWAUKEE</p>
            <p className="text-[10px] text-zinc-500">WMS Platform</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                  active ? 'bg-[#E31837] text-white font-medium' : 'hover:bg-white/10 hover:text-white'
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="h-8 w-8 rounded-full bg-[#E31837]/20 text-[#ff5c77] flex items-center justify-center text-xs font-bold uppercase">
              {profile.full_name?.[0] || profile.email[0]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white truncate">{profile.full_name || profile.email}</p>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">{ROLE_LABELS[profile.role]}</p>
            </div>
            <button onClick={signOut} title="Sign out" className="p-1.5 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-40 h-16 bg-background/80 backdrop-blur border-b flex items-center gap-3 px-4 md:px-6">
          {/* mobile nav sheet */}
          <details className="md:hidden relative">
            <summary className="list-none cursor-pointer p-2 rounded-lg hover:bg-accent">
              {pathname === '/dashboard' ? <X className="h-5 w-5" /> : <Warehouse className="h-5 w-5" />}
            </summary>
            <div className="absolute left-0 top-12 w-64 bg-popover border rounded-xl shadow-lg p-2 z-50">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-accent">
                  <item.icon className="h-4 w-4" /> {item.label}
                </Link>
              ))}
              <button onClick={signOut} className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-accent text-destructive">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </details>

          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search assets, serials, POs… (global search)" className="pl-9 h-9 rounded-full bg-card" />
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Toggle dark mode">
              <Sun className="h-4 w-4 dark:hidden" />
              <Moon className="hidden h-4 w-4 dark:block" />
            </Button>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-4 w-4" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#E31837]" />
            </Button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
