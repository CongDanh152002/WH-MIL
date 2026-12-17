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
import { Loader2, QrCode, ScanLine, ArrowDownToDot, ArrowUpFromDot } from 'lucide-react';
import { toast } from 'sonner';
import { formatDateTime } from '@/lib/constants';

interface InvRow { id: string; asset_id: string; model: string | null; status: string; quantity_available: number; quantity_on_hand: number; quantity_assigned: number }
interface TxRow {
  id: string; type: string; condition: string | null; comments: string | null; created_at: string;
  inventory: { asset_id: string; model: string | null } | null;
  profiles: { full_name: string; email: string } | null;
}

export default function CheckInOutPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<InvRow[]>([]);
  const [txs, setTxs] = useState<TxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [scan, setScan] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialogAsset, setDialogAsset] = useState<InvRow | null>(null);
  const [dialogType, setDialogType] = useState<'check_out' | 'return' | 'check_in'>('check_out');
  const [condition, setCondition] = useState('good');
  const [comments, setComments] = useState('');

  const load = async () => {
    setLoading(true);
    const [inv, tx] = await Promise.all([
      supabase.from('inventory').select('id, asset_id, model, status, quantity_available, quantity_on_hand, quantity_assigned').order('asset_id'),
      supabase.from('transactions').select('*, inventory(asset_id, model), profiles(full_name, email)').order('created_at', { ascending: false }).limit(30),
    ]);
    if (inv.data) setRows(inv.data);
    if (tx.data) setTxs(tx.data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openDialog = (asset: InvRow, type: 'check_out' | 'return' | 'check_in') => {
    setDialogAsset(asset);
    setDialogType(type);
    setCondition('good');
    setComments('');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dialogAsset || !profile) return;
    setBusy(true);
    const { error } = await supabase.from('transactions').insert({
      inventory_id: dialogAsset.id,
      user_id: profile.id,
      type: dialogType,
      condition,
      comments: comments || null,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`${dialogType.replace('_', ' ')} logged for ${dialogAsset.asset_id}`);
    setDialogAsset(null);
    load();
  };

  const scanAsset = async (e: FormEvent) => {
    e.preventDefault();
    const q = scan.trim().toLowerCase();
    if (!q) return;
    setBusy(true);
    const match = rows.find((r) =>
      r.asset_id.toLowerCase() === q || r.asset_id.toLowerCase().includes(q)
    );
    setBusy(false);
    if (!match) { toast.error(`No asset matched "${scan}"`); return; }
    openDialog(match, match.quantity_available > 0 ? 'check_out' : 'return');
    setScan('');
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Check In / Check Out</h1>
        <p className="text-sm text-muted-foreground">Scan an asset or pick from the list to borrow, return, or check in tools. Every action is logged with your name and time.</p>
      </div>

      {/* Scan bar */}
      <Card className="card-shadow border-none">
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <ScanLine className="h-5 w-5 text-primary" />
          </div>
          <form onSubmit={scanAsset} className="flex flex-1 gap-2 min-w-64">
            <Input placeholder="Scan QR / barcode or type asset ID (e.g. BM-T00001)" value={scan} onChange={(e) => setScan(e.target.value)} />
            <Button type="submit" disabled={busy} className="font-semibold">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4 mr-1" />} Scan
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Assets ready for checkout</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-[480px] overflow-y-auto">
            {loading && <Loader2 className="h-6 w-6 animate-spin mx-auto my-8 text-muted-foreground" />}
            {rows.filter((r) => r.quantity_available > 0).map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-semibold">{r.asset_id}</p>
                  <p className="text-xs text-muted-foreground">{r.model} · {r.quantity_available} available</p>
                </div>
                <Button size="sm" className="font-semibold" onClick={() => openDialog(r, 'check_out')}>
                  <ArrowUpFromDot className="h-3.5 w-3.5 mr-1" /> Check Out
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Return / check in</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-[480px] overflow-y-auto">
            {rows.filter((r) => r.quantity_assigned > 0 || r.status === 'assigned').map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-semibold">{r.asset_id}</p>
                  <p className="text-xs text-muted-foreground">{r.model} · {r.quantity_assigned} assigned out</p>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => openDialog(r, 'return')}>
                    <ArrowDownToDot className="h-3.5 w-3.5 mr-1" /> Return
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openDialog(r, 'check_in')}>Check In</Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="card-shadow border-none">
        <CardHeader className="pb-2"><CardTitle className="text-base">Transaction history</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {txs.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No transactions yet.</p>}
          {txs.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between rounded-lg border p-3 gap-2">
              <div>
                <p className="text-sm font-medium capitalize">{t.type.replace('_', ' ')} — {t.inventory?.asset_id}</p>
                <p className="text-xs text-muted-foreground">
                  {t.profiles?.full_name || t.profiles?.email} · {formatDateTime(t.created_at)}
                  {t.condition ? ` · condition: ${t.condition}` : ''}
                  {t.comments ? ` · "${t.comments}"` : ''}
                </p>
              </div>
              <StatusBadge status={t.type === 'check_out' ? 'assigned' : 'available'} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={!!dialogAsset} onOpenChange={(o) => !o && setDialogAsset(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="capitalize">{dialogType.replace('_', ' ')} — {dialogAsset?.asset_id}</DialogTitle>
            <DialogDescription>{dialogAsset?.model} · your name and the timestamp are logged automatically.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Condition</Label>
              <div className="flex gap-2">
                {['good', 'fair', 'damaged'].map((c) => (
                  <Button key={c} type="button" variant={condition === c ? 'default' : 'outline'} size="sm" className="capitalize flex-1" onClick={() => setCondition(c)}>
                    {c}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tx-comments">Comments</Label>
              <Textarea id="tx-comments" rows={3} placeholder="Anything worth noting about this handover…" value={comments} onChange={(e) => setComments(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogAsset(null)}>Cancel</Button>
              <Button type="submit" disabled={busy} className="font-semibold">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
