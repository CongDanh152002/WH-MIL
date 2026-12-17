'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, ShieldCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ROLE_LABELS } from '@/lib/constants';
import type { Role } from '@/components/auth-provider';

interface ProfileRow { id: string; email: string; full_name: string; role: Role }

const PERMISSIONS: Record<Role, string[]> = {
  admin: ['Manage users', 'Create / edit / delete inventory', 'Approve transfers', 'Approve scrap', 'Export reports', 'Full dashboard', 'Audit trail'],
  engineer: ['View inventory', 'Borrow / return tools', 'Submit transfer requests', 'Create maintenance tickets', 'View reports'],
  technician: ['Check in / check out', 'Return tools', 'Update maintenance', 'Record calibrations'],
  manager: ['Dashboard', 'Approve transfers & scrap', 'View reports', 'View audit trail'],
  guest: ['View dashboard only'],
};

const ROLE_ORDER: Role[] = ['admin', 'manager', 'engineer', 'technician', 'guest'];

export default function UsersPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = async () => {
    const { data } = await supabase.from('profiles').select('id, email, full_name, role').order('full_name');
    if (data) setRows(data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  if (profile?.role !== 'admin') {
    return (
      <div className="py-24 text-center animate-fade-up">
        <ShieldCheck className="h-10 w-10 mx-auto text-muted-foreground opacity-40" />
        <h1 className="mt-4 text-xl font-bold">Admin only</h1>
        <p className="text-sm text-muted-foreground mt-1">Only administrators can manage user roles and permissions.</p>
      </div>
    );
  }

  const changeRole = async (p: ProfileRow, role: Role) => {
    if (p.id === profile?.id) { toast.error('You cannot change your own role'); return; }
    const { error } = await supabase.from('profiles').update({ role }).eq('id', p.id);
    if (error) { toast.error(error.message); return; }
    toast.success(`${p.full_name || p.email} is now ${ROLE_LABELS[role]}`);
    load();
  };

  const filtered = rows.filter((r) =>
    [r.email, r.full_name, r.role].some((v) => v.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">User Permissions</h1>
        <p className="text-sm text-muted-foreground">Role-based access control. Change a person&apos;s role to change what they can do across the whole system.</p>
      </div>

      {/* Permission matrix */}
      <div className="grid md:grid-cols-3 lg:grid-cols-5 gap-3">
        {ROLE_ORDER.map((role) => (
          <Card key={role} className="card-shadow border-none">
            <CardContent className="p-4">
              <p className="font-semibold text-sm mb-2">{ROLE_LABELS[role]}</p>
              <ul className="space-y-1">
                {PERMISSIONS[role].map((perm) => (
                  <li key={perm} className="text-xs text-muted-foreground flex gap-1.5"><span className="text-primary">•</span>{perm}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="relative max-w-sm">
        <Loader2 className="hidden" />
        <Input placeholder="Search users…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <Card className="card-shadow border-none overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  {['User', 'Email', 'Role'].map((h) => <th key={h} className="px-3 py-2.5 text-xs font-semibold text-muted-foreground">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={3} className="p-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></td></tr>}
                {!loading && filtered.length === 0 && (
                  <tr><td colSpan={3} className="p-10 text-center text-muted-foreground"><Users className="h-8 w-8 mx-auto mb-2 opacity-40" />No users found.</td></tr>
                )}
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold uppercase">
                          {(r.full_name || r.email)[0]}
                        </div>
                        <span className="font-medium">{r.full_name || '—'}</span>
                        {r.id === profile?.id && <Badge variant="outline" className="text-[10px]">you</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{r.email}</td>
                    <td className="px-3 py-2.5">
                      {r.id === profile?.id ? (
                        <Badge className="bg-primary">{ROLE_LABELS[r.role]}</Badge>
                      ) : (
                        <Select value={r.role} onValueChange={(v) => changeRole(r, v as Role)}>
                          <SelectTrigger className="w-36 h-8"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {ROLE_ORDER.map((role) => <SelectItem key={role} value={role}>{ROLE_LABELS[role]}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
