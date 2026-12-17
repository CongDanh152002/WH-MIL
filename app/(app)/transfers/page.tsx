'use client';

import { useEffect, useState, FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Plus, ArrowLeftRight, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatDateTime, formatDate, isApprover } from '@/lib/constants';

interface TransferRow {
  id: string; status: string; reason: string | null; comments: string | null;
  expected_return_date: string | null; created_at: string; decided_at: string | null;
  inventory: { asset_id: string; model: string | null } | null;
  from_user: { full_name: string; email: string } | null;
  to_user: { full_name: string; email: string } | null;
}
interface InvRow { id: string; asset_id: string; model: string | null }
interface Profile { id: string; full_name: string; email: string }

export default function TransfersPage() {
  const { profile } = useAuth();
  const approver = isApprover(profile?.role);
  const [rows, setRows] = useState<TransferRow[]>([]);
  const [assets, setAssets] = useState<InvRow[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ inventory_id: '', to_user: '', expected_return_date: '', reason: '' });

  const load = async () => {
    setLoading(true);
    const [tr, inv, prof] = await Promise.all([
      supabase.from('transfers').select('*, inventory(asset_id, model), from_user(full_name, email), to_user(full_name, email)').order('created_at', { ascending: false }),
      supabase.from('inventory').select('id, asset_id, model').order('asset_id'),
      supabase.from('profiles').select('id, full_name, email'),
    ]);
    if (tr.data) setRows(tr.data);
    if (inv.data) setAssets(inv.data);
    if (prof.data) setProfiles(prof.data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    const { error } = await supabase.from('transfers').insert({
      inventory_id: form.inventory_id,
      from_user: profile.id,
      to_user: form.to_user || null,
      expected_return_date: form.expected_return_date || null,
      reason: form.reason || null,
      requested_by: profile.id,
      status: 'pending',
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Transfer request submitted — a manager has been notified');
    setDialogOpen(false);
    setForm({ inventory_id: '', to_user: '', expected_return_date: '', reason: '' });
    load();
  };

  const decide = async (t: TransferRow, status: 'approved' | 'rejected') => {
    const { error } = await supabase.from('transfers').update({
      status,
      decided_by: profile?.id,
      decided_at: new Date().toISOString(),
    }).eq('id', t.id);
    if (error) { toast.error(error.message); return; }
    toast.success(`Transfer ${status}`);
    load();
  };

  const pending = rows.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transfer Requests</h1>
          <p className="text-sm text-muted-foreground">{pending.length} pending approval · {rows.length} total</p>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="font-semibold"><Plus className="h-4 w-4 mr-2" /> New Request</Button>
      </div>

      {approver && pending.length > 0 && (
        <Card className="card-shadow border-none border-l-4 border-l-primary">
          <CardHeader className="pb-2"><CardTitle className="text-base">Approval queue</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {pending.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <div>
                  <p className="text-sm font-semibold">{t.inventory?.asset_id} — {t.inventory?.model}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.from_user?.full_name || t.from_user?.email} → {t.to_user?.full_name || t.to_user?.email || 'unassigned'}
                    {t.expected_return_date ? ` · return by ${formatDate(t.expected_return_date)}` : ''}
                  </p>
                  {t.reason && <p className="text-xs text-muted-foreground mt-0.5">Reason: {t.reason}</p>}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="font-semibold" onClick={() => decide(t, 'approved')}><Check className="h-3.5 w-3.5 mr-1" /> Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => decide(t, 'rejected')}><X className="h-3.5 w-3.5 mr-1" /> Reject</Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="card-shadow border-none">
        <CardHeader className="pb-2"><CardTitle className="text-base">Transfer history</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {loading && <Loader2 className="h-6 w-6 animate-spin mx-auto my-8 text-muted-foreground" />}
          {!loading && rows.length === 0 && (
            <p className="text-sm text-muted-foreground py-8 text-center">
              <ArrowLeftRight className="h-8 w-8 mx-auto mb-2 opacity-40" />No transfer requests yet.
            </p>
          )}
          {rows.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{t.inventory?.asset_id} — {t.inventory?.model}</p>
                <p className="text-xs text-muted-foreground">
                  {t.from_user?.full_name || t.from_user?.email} → {t.to_user?.full_name || t.to_user?.email || 'unassigned'} · {formatDateTime(t.created_at)}
                </p>
                {t.reason && <p className="text-xs text-muted-foreground">Reason: {t.reason}</p>}
              </div>
              <StatusBadge status={t.status} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New transfer request</DialogTitle>
            <DialogDescription>Pick the asset and the receiving owner. A manager will review it.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Asset *</Label>
              <Select required value={form.inventory_id} onValueChange={(v) => setForm({ ...form, inventory_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select asset" /></SelectTrigger>
                <SelectContent>{assets.map((a) => <SelectItem key={a.id} value={a.id}>{a.asset_id} — {a.model}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>New owner</Label>
              <Select value={form.to_user} onValueChange={(v) => setForm({ ...form, to_user: v })}>
                <SelectTrigger><SelectValue placeholder="Select person" /></SelectTrigger>
                <SelectContent>{profiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name || p.email}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tr-date">Expected return date</Label>
              <Input id="tr-date" type="date" value={form.expected_return_date} onChange={(e) => setForm({ ...form, expected_return_date: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tr-reason">Reason</Label>
              <Textarea id="tr-reason" rows={3} required placeholder="Why does this asset need to move?" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving} className="font-semibold">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Submit request'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
