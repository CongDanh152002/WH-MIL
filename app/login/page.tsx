'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, Role } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Wrench, Lock, Mail, Loader2 } from 'lucide-react';

const DEMO_ACCOUNTS: { role: Role; email: string; password: string; label: string }[] = [
  { role: 'admin', email: 'admin@milwaukee.demo', password: 'Milwaukee2026!', label: 'Admin' },
  { role: 'engineer', email: 'engineer@milwaukee.demo', password: 'Milwaukee2026!', label: 'Engineer' },
  { role: 'technician', email: 'technician@milwaukee.demo', password: 'Milwaukee2026!', label: 'Technician' },
  { role: 'manager', email: 'manager@milwaukee.demo', password: 'Milwaukee2026!', label: 'Manager' },
];

export default function LoginPage() {
  const { signIn, user, loading, profile } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && profile) router.replace('/');
  }, [loading, user, profile, router]);

  const doSignIn = async (em: string, pw: string) => {
    setError(null);
    setBusy(true);
    const { error: err } = await signIn(em, pw);
    if (err) setError(err);
    setBusy(false);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    doSignIn(email, password);
  };

  return (
    <div className="min-h-screen flex">
      {/* left brand panel */}
      <div className="hidden lg:flex flex-col justify-between bg-[#1F1F1F] text-white w-[45%] p-10">
        <div className="flex items-center gap-3">
          <div className="bg-[#E31837] rounded-xl p-2.5">
            <Wrench className="h-7 w-7" />
          </div>
          <div>
            <p className="font-bold text-lg tracking-tight leading-none">MILWAUKEE</p>
            <p className="text-xs text-zinc-400 mt-1">Warehouse Management System</p>
          </div>
        </div>
        <div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Nothing but<br />heavy duty.
          </h1>
          <p className="mt-4 text-zinc-400 max-w-sm leading-relaxed">
            Manage thousands of tools, prototypes, and test equipment across warehouses and projects — with full audit trails, calibration tracking, and approval workflows.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-6 text-center">
          <div><p className="text-2xl font-bold text-[#E31837]">5,000+</p><p className="text-xs text-zinc-500">Assets tracked</p></div>
          <div><p className="text-2xl font-bold text-[#E31837]">99.9%</p><p className="text-xs text-zinc-500">Calibration SLA</p></div>
          <div><p className="text-2xl font-bold text-[#E31837]">24/7</p><p className="text-xs text-zinc-500">Audit visibility</p></div>
        </div>
      </div>

      {/* right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background">
        <Card className="w-full max-w-md card-shadow border-none animate-fade-up">
          <CardHeader className="text-center">
            <div className="mx-auto lg:hidden bg-[#E31837] rounded-xl p-2.5 w-fit mb-2">
              <Wrench className="h-6 w-6 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold">Sign in to WMS</CardTitle>
            <CardDescription>Use your work account to continue</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="email" type="email" required placeholder="you@company.com" className="pl-9" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="password" type="password" required placeholder="••••••••" className="pl-9" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" disabled={busy} className="w-full h-11 font-semibold">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t">
              <p className="text-xs text-muted-foreground text-center mb-3">Demo accounts — one click to explore each role</p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((a) => (
                  <Button key={a.role} variant="outline" size="sm" disabled={busy} onClick={() => doSignIn(a.email, a.password)}>
                    {a.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
