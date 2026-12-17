'use client';

import { useEffect, useState, FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Plus, Trash2, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatDateTime, formatMoney, isApprover } from '@/lib/constants';

interface ScrapRow {
  id: string; inventory_id: string; quantity: number; reason: string; scrap_cost: number; replacement: string | null; status: string; created_at: string;
  inventory: { asset_id: string; model: string | null } | null;
  profiles: { full_name: string; email: string } | null;
}
interface InvRow { id: string; asset_id: string; model: string | null; quantity_on_hand: number }

const EMPTY = { inventory_id: '', quantity: '1', reason: '', scrap_cost: '0', replacement: '' };

export default function ScrapPage() {
  const { profile } = useAuth();
  const approver = isApprover(profile?.role);
  const [rows, setRows] = useState<ScrapRow[]>([]);
  const [assets, setAssets] = useState<InvRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const load = async () => {
    setLoading(true);
    const [scrap, inv] = await Promise.all([
      supabase.from('scrap_requests').select('id, inventory_id, quantity, reason, scrap_cost, created_at, status, replacement, inventory(asset_id, model), profiles!scrap_requests_requested_by_fkey(full_name, email)').order('created_at', { ascending: false }),
      supabase.from('inventory').select('id, asset_id, model, quantity_on_hand').order('asset_id'),
    ]);
    if (scrap.data) setRows(scrap.data as unknown as ScrapRow[]);
    if (inv.data) setAssets(inv.data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    const { error } = await supabase.from('scrap_requests').insert({
      inventory_id: form.inventory_id,
      quantity: Number(form.quantity) || 1,
      reason: form.reason,
      scrap_cost: Number(form.scrap_cost) || 0,
      replacement: form.replacement || null,
      requested_by: profile.id,
      status: 'pending',
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Scrap request submitted for approval');
    setDialogOpen(false);
    setForm(EMPTY);
    load();
  };

  const decide = async (r: ScrapRow, status: 'approved' | 'rejected') => {
    const { error } = await supabase.from('scrap_requests').update({
      status,
      approved_by: profile?.id,
    }).eq('id', r.id);
    if (error) { toast.error(error.message); return; }
    if (status === 'approved') {
      const { data: asset } = await supabase.from('inventory').select('id, quantity_on_hand, quantity_scrapped, status').eq('id', r.inventory_id).maybeSingle();
      if (asset) {
        const qty = Math.min(r.quantity, asset.quantity_on_hand);
        const patch: Record<string, unknown> = {
          quantity_on_hand: asset.quantity_on_hand - qty,
          quantity_scrapped: asset.quantity_scrapped + qty,
        };
        if (asset.quantity_on_hand - qty === 0) patch.status = 'scrapped';
        await supabase.from('inventory').update(patch).eq('id', asset.id);
      }
    }
    toast.success(`Scrap request ${status}`);
    load();
  };

  const pending = rows.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Scrap</h1>
          <p className="text-sm text-muted-foreground">{pending.length} pending · total scrap value {formatMoney(rows.reduce((s, r) => s + Number(r.scrap_cost), 0))}</p>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="font-semibold"><Plus className="h-4 w-4 mr-2" /> Submit Scrap Request</Button>
      </div>

      {approver && pending.length > 0 && (
        <Card className="card-shadow border-none border-l-4 border-l-destructive">
          <CardContent className="p-4 space-y-2">
            <p className="text-sm font-semibold">Pending approvals</p>
            {pending.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <div>
                  <p className="text-sm font-semibold">{r.inventory?.asset_id} × {r.quantity}</p>
                  <p className="text-xs text-muted-foreground">{r.reason} · by {r.profiles?.full_name || r.profiles?.email} · {formatDateTime(r.created_at)}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="font-semibold" onClick={() => decide(r, 'approved')}><Check className="h-3.5 w-3.5 mr-1" /> Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => decide(r, 'rejected')}><X className="h-3.5 w-3.5 mr-1" /> Reject</Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="card-shadow border-none">
        <CardContent className="p-4 space-y-2">
          {loading && <Loader2 className="h-6 w-6 animate-spin mx-auto my-8 text-muted-foreground" />}
          {!loading && rows.length === 0 && (
            <p className="text-sm text-muted-foreground py-8 text-center"><Trash2 className="h-8 w-8 mx-auto mb-2 opacity-40" />No scrap requests yet.</p>
          )}
          {rows.filter((r) => r.status !== 'pending' || !approver).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div>
                <p className="text-sm font-semibold">{r.inventory?.asset_id} × {r.quantity}</p>
                <p className="text-xs text-muted-foreground">{r.reason} · {formatMoney(Number(r.scrap_cost))} · {formatDateTime(r.created_at)}</p>
                {r.replacement && <p className="text-xs text-muted-foreground">Replacement: {r.replacement}</p>}
              </div>
              <StatusBadge status={r.status} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Submit scrap request</DialogTitle>
            <DialogDescription>Describe what is being scrapped and why. A manager will approve it.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Asset *</Label>
              <Select required value={form.inventory_id} onValueChange={(v) => setForm({ ...form, inventory_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select asset" /></SelectTrigger>
                <SelectContent>{assets.map((a) => <SelectItem key={a.id} value={a.id}>{a.asset_id} — {a.model}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="scrap-qty">Quantity *</Label>
                <Input id="scrap-qty" type="number" min={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scrap-cost">Scrap cost (USD)</Label>
                <Input id="scrap-cost" type="number" min={0} step="0.01" value={form.scrap_cost} onChange={(e) => setForm({ ...form, scrap_cost: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="scrap-reason">Reason *</Label>
              <Textarea id="scrap-reason" rows={3} required placeholder="Damaged beyond repair, end of life, safety…" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="scrap-repl">Replacement</Label>
              <Input id="scrap-repl" placeholder="e.g. reorder PO-2025-001" value={form.replacement} onChange={(e) => setForm({ ...form, replacement: e.target.value })} />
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
