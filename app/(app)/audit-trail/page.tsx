'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { ScrollText, Search, ShieldAlert, Loader2 } from 'lucide-react';
import { formatDateTime } from '@/lib/constants';

interface AuditRow {
  id: string; action: string; entity: string; entity_id: string | null;
  before_data: Record<string, unknown> | null; after_data: Record<string, unknown> | null; created_at: string;
  profiles: { full_name: string; email: string } | null;
}

export default function AuditTrailPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('audit_logs')
        .select('*, profiles(full_name, email)')
        .order('created_at', { ascending: false })
        .limit(200);
      if (data) setRows(data);
      setLoading(false);
    })();
  }, []);

  if (profile?.role !== 'admin') {
    return (
      <div className="py-24 text-center animate-fade-up">
        <ShieldAlert className="h-10 w-10 mx-auto text-muted-foreground opacity-40" />
        <h1 className="mt-4 text-xl font-bold">Admin only</h1>
        <p className="text-sm text-muted-foreground mt-1">The audit trail is visible to administrators and can never be deleted.</p>
      </div>
    );
  }

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    if (!q) return true;
    return [r.action, r.entity, r.entity_id, r.profiles?.full_name, r.profiles?.email]
      .some((v) => v?.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Audit Trail</h1>
          <p className="text-sm text-muted-foreground">Every action is recorded — who, what, when, before, and after. Records cannot be deleted.</p>
        </div>
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Filter by action, entity, user…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <Card className="card-shadow border-none">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  {['When', 'Who', 'Action', 'Entity', 'Details'].map((h) => (
                    <th key={h} className="px-3 py-2.5 text-xs font-semibold text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={5} className="p-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></td></tr>}
                {!loading && filtered.length === 0 && (
                  <tr><td colSpan={5} className="p-10 text-center text-muted-foreground"><ScrollText className="h-8 w-8 mx-auto mb-2 opacity-40" />No audit entries yet.</td></tr>
                )}
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-3 py-2.5 whitespace-nowrap text-xs">{formatDateTime(r.created_at)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{r.profiles?.full_name || r.profiles?.email || 'system'}</td>
                    <td className="px-3 py-2.5 font-medium capitalize">{r.action}</td>
                    <td className="px-3 py-2.5">{r.entity}{r.entity_id ? ` #${r.entity_id.slice(0, 8)}` : ''}</td>
                    <td className="px-3 py-2.5 max-w-md truncate text-xs text-muted-foreground font-mono">
                      {r.before_data ? `before: ${JSON.stringify(r.before_data)} ` : ''}
                      {r.after_data ? `after: ${JSON.stringify(r.after_data)}` : ''}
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
