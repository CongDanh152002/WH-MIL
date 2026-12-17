'use client';

import { useEffect, useMemo, useState, FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Warehouse, Plus, Pencil, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { isAdmin } from '@/lib/constants';

interface Warehouse { id: string; name: string; code: string }
interface Location { id: string; warehouse_id: string; zone: string; rack: string; shelf: string; bin: string | null }
interface InvRow { id: string; asset_id: string; model: string | null; status: string; quantity_on_hand: number; location_id: string | null }

const EMPTY_LOC = { warehouse_id: '', zone: '', rack: '', shelf: '', bin: '' };

export default function WarehouseMapPage() {
  const { profile } = useAuth();
  const admin = isAdmin(profile?.role);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [rows, setRows] = useState<InvRow[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_LOC);

  const load = async () => {
    setLoading(true);
    const [wh, loc, inv] = await Promise.all([
      supabase.from('warehouses').select('id, name, code'),
      supabase.from('locations').select('id, warehouse_id, zone, rack, shelf, bin'),
      supabase.from('inventory').select('id, asset_id, model, status, quantity_on_hand, location_id'),
    ]);
    if (wh.data) setWarehouses(wh.data);
    if (loc.data) setLocations(loc.data);
    if (inv.data) setRows(inv.data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const density = useMemo(() => {
    const map = new Map<string, { units: number; assets: InvRow[] }>();
    locations.forEach((l) => map.set(l.id, { units: 0, assets: [] }));
    rows.forEach((r) => {
      if (r.location_id && map.has(r.location_id)) {
        const entry = map.get(r.location_id)!;
        entry.units += r.quantity_on_hand;
        entry.assets.push(r);
      }
    });
    return map;
  }, [locations, rows]);

  const maxUnits = Math.max(1, ...Array.from(density.values()).map((d) => d.units));
  const selectedAssets = selected ? density.get(selected)?.assets ?? [] : [];

  const openCreate = () => { setEditingId(null); setForm(EMPTY_LOC); setDialogOpen(true); };
  const openEdit = (l: Location) => {
    setEditingId(l.id);
    setForm({ warehouse_id: l.warehouse_id, zone: l.zone, rack: l.rack, shelf: l.shelf, bin: l.bin ?? '' });
    setDialogOpen(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      warehouse_id: form.warehouse_id,
      zone: form.zone.trim().toUpperCase(),
      rack: form.rack.trim().toUpperCase(),
      shelf: form.shelf.trim().toUpperCase(),
      bin: form.bin.trim() ? form.bin.trim().toUpperCase() : null,
    };
    const err = editingId
      ? (await supabase.from('locations').update(payload).eq('id', editingId)).error
      : (await supabase.from('locations').insert(payload)).error;
    setSaving(false);
    if (err) { toast.error(err.message); return; }
    toast.success(editingId ? 'Location updated' : 'Location created');
    setDialogOpen(false);
    load();
  };

  const remove = async (l: Location) => {
    const inUse = rows.some((r) => r.location_id === l.id);
    if (inUse) { toast.error('This location still holds assets — move them first'); return; }
    const { error } = await supabase.from('locations').delete().eq('id', l.id);
    if (error) { toast.error(error.message); return; }
    if (selected === l.id) setSelected(null);
    toast.success('Location deleted');
    load();
  };

  if (loading) return <div className="grid md:grid-cols-2 gap-4">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}</div>;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Warehouse Map</h1>
          <p className="text-sm text-muted-foreground">Warehouse → Zone → Rack → Shelf → Bin. Color intensity shows how full each spot is. Click a spot to see its assets.</p>
        </div>
        {admin && (
          <Button onClick={openCreate} className="font-semibold"><Plus className="h-4 w-4 mr-2" /> Add Location</Button>
        )}
      </div>

      {warehouses.map((w) => {
        const whLocs = locations.filter((l) => l.warehouse_id === w.id);
        return (
          <Card key={w.id} className="card-shadow border-none">
            <CardHeader className="pb-3 flex-row items-center gap-2 space-y-0">
              <Warehouse className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">{w.name} <span className="text-muted-foreground font-normal text-sm">({w.code})</span></CardTitle>
            </CardHeader>
            <CardContent>
              {whLocs.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">No storage locations defined for this warehouse yet.{admin ? ' Use "Add Location" to create one.' : ''}</p>}
              <div className="flex flex-wrap gap-3">
                {whLocs.map((l) => {
                  const d = density.get(l.id);
                  const intensity = (d?.units ?? 0) / maxUnits;
                  return (
                    <div
                      key={l.id}
                      className={cn(
                        'rounded-xl border-2 p-3 w-40 text-left transition-all hover:scale-[1.03] hover:shadow-md relative group cursor-pointer',
                        selected === l.id ? 'border-primary' : 'border-border'
                      )}
                      style={{ background: `hsl(348 81% 49% / ${0.05 + intensity * 0.35})` }}
                      onClick={() => setSelected(l.id)}
                    >
                      {admin && (
                        <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            title="Edit location"
                            onClick={(e) => { e.stopPropagation(); openEdit(l); }}
                            className="p-1 rounded-md bg-background/90 hover:bg-accent"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            title="Delete location"
                            onClick={(e) => { e.stopPropagation(); remove(l); }}
                            className="p-1 rounded-md bg-background/90 hover:bg-destructive hover:text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      <p className="font-semibold text-sm">Zone {l.zone} · Rack {l.rack}</p>
                      <p className="text-xs text-muted-foreground">Shelf {l.shelf}{l.bin ? ` · Bin ${l.bin}` : ''}</p>
                      <p className="text-xs mt-1.5 font-medium">{d?.units ?? 0} units · {d?.assets.length ?? 0} asset types</p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {selected && (
        <Card className="card-shadow border-none animate-fade-up">
          <CardHeader className="pb-2"><CardTitle className="text-base">Assets at selected location</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {selectedAssets.length === 0 && <p className="text-sm text-muted-foreground">This spot is empty.</p>}
            {selectedAssets.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-semibold">{a.asset_id}</p>
                  <p className="text-xs text-muted-foreground">{a.model} · {a.quantity_on_hand} on hand</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit storage location' : 'New storage location'}</DialogTitle>
            <DialogDescription>Pick the warehouse and define Zone / Rack / Shelf / Bin codes.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Warehouse *</Label>
              <Select required value={form.warehouse_id} onValueChange={(v) => setForm({ ...form, warehouse_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select warehouse" /></SelectTrigger>
                <SelectContent>{warehouses.map((w) => <SelectItem key={w.id} value={w.id}>{w.name} ({w.code})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {([['Zone *', 'zone'], ['Rack *', 'rack'], ['Shelf *', 'shelf'], ['Bin', 'bin']] as const).map(([label, key]) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={`loc-${key}`}>{label}</Label>
                  <Input id={`loc-${key}`} required={label.includes('*')} placeholder={key === 'bin' ? 'optional' : 'e.g. A1'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving} className="font-semibold">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editingId ? 'Save changes' : 'Create location'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
