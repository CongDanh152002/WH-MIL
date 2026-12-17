'use client';

import { useEffect, useState, useMemo, FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Search, Plus, Package, Loader2, Filter, FileSpreadsheet } from 'lucide-react';
import { STATUSES, formatDate, formatMoney, isAdmin } from '@/lib/constants';

interface InvRow {
  id: string; asset_id: string; tracking_code: string | null; barcode: string | null;
  project_id: string | null; model: string | null; description: string | null;
  category_id: string | null; brand: string | null; serial_number: string | null;
  purchase_order: string | null; supplier: string | null; purchase_date: string | null;
  warranty_expiration: string | null; calibration_date: string | null;
  current_owner: string | null; location_id: string | null; status: string;
  quantity_on_hand: number; quantity_available: number; quantity_assigned: number;
  quantity_maintenance: number; quantity_reserved: number; quantity_scrapped: number;
  asset_value: number; notes: string | null;
}
interface Ref { id: string; name?: string; code?: string; zone?: string; rack?: string; shelf?: string; bin?: string }
interface Profile { id: string; full_name: string; email: string }

const EMPTY: Partial<InvRow> = {
  asset_id: '', model: '', description: '', brand: '', serial_number: '', supplier: '',
  purchase_order: '', status: 'available', quantity_on_hand: 0, quantity_available: 0,
  quantity_assigned: 0, quantity_maintenance: 0, quantity_reserved: 0, quantity_scrapped: 0, asset_value: 0,
};

export default function InventoryPage() {
  const { profile } = useAuth();
  const admin = isAdmin(profile?.role);
  const [rows, setRows] = useState<InvRow[]>([]);
  const [projects, setProjects] = useState<Ref[]>([]);
  const [categories, setCategories] = useState<Ref[]>([]);
  const [locations, setLocations] = useState<Ref[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<InvRow | null>(null);
  const [form, setForm] = useState<Partial<InvRow>>(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [inv, prj, cat, loc, prof] = await Promise.all([
      supabase.from('inventory').select('*').order('asset_id'),
      supabase.from('projects').select('id, name, code'),
      supabase.from('categories').select('id, name'),
      supabase.from('locations').select('id, zone, rack, shelf, bin, warehouse_id'),
      supabase.from('profiles').select('id, full_name, email'),
    ]);
    if (inv.data) setRows(inv.data);
    if (prj.data) setProjects(prj.data);
    if (cat.data) setCategories(cat.data);
    if (loc.data) setLocations(loc.data);
    if (prof.data) setProfiles(prof.data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (projectFilter !== 'all' && r.project_id !== projectFilter) return false;
      if (!q) return true;
      return [r.asset_id, r.model, r.description, r.serial_number, r.purchase_order, r.supplier, r.brand, r.barcode, r.tracking_code]
        .some((v) => v?.toLowerCase().includes(q));
    });
  }, [rows, search, statusFilter, projectFilter]);

  const exportExcel = () => {
    const data = filtered.map((r) => ({
      'Asset ID': r.asset_id,
      Model: r.model ?? '',
      Description: r.description ?? '',
      Category: refName(r.category_id, categories),
      Project: refName(r.project_id, projects),
      Brand: r.brand ?? '',
      'Serial Number': r.serial_number ?? '',
      'Purchase Order': r.purchase_order ?? '',
      Supplier: r.supplier ?? '',
      Status: r.status,
      'On Hand': r.quantity_on_hand,
      Available: r.quantity_available,
      Assigned: r.quantity_assigned,
      'Under Maintenance': r.quantity_maintenance,
      Reserved: r.quantity_reserved,
      Scrapped: r.quantity_scrapped,
      'Asset Value (USD)': r.asset_value,
      'Total Value (USD)': r.asset_value * r.quantity_on_hand,
      Location: r.location_id ? refName(r.location_id, locations) : '',
      Notes: r.notes ?? '',
    }));
    if (data.length === 0) { toast.error('Nothing to export'); return; }
    const worksheet = XLSX.utils.json_to_sheet(data);
    worksheet['!cols'] = data.map(() => ({ wch: 18 }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventory');
    XLSX.writeFile(workbook, `inventory-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success(`Exported ${data.length} rows to Excel`);
  };

  const openCreate = () => { setEditing(null); setForm(EMPTY); setDialogOpen(true); };
  const openEdit = (r: InvRow) => { setEditing(r); setForm(r); setDialogOpen(true); };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      asset_id: form.asset_id, model: form.model || null, description: form.description || null,
      brand: form.brand || null, serial_number: form.serial_number || null, supplier: form.supplier || null,
      purchase_order: form.purchase_order || null, status: form.status,
      project_id: form.project_id || null, category_id: form.category_id || null,
      location_id: form.location_id || null, current_owner: form.current_owner || null,
      purchase_date: form.purchase_date || null, warranty_expiration: form.warranty_expiration || null,
      calibration_date: form.calibration_date || null,
      quantity_on_hand: Number(form.quantity_on_hand) || 0,
      quantity_available: Number(form.quantity_available) || 0,
      quantity_assigned: Number(form.quantity_assigned) || 0,
      quantity_maintenance: Number(form.quantity_maintenance) || 0,
      quantity_reserved: Number(form.quantity_reserved) || 0,
      quantity_scrapped: Number(form.quantity_scrapped) || 0,
      asset_value: Number(form.asset_value) || 0,
      notes: form.notes || null,
    };
    const err = editing
      ? (await supabase.from('inventory').update(payload).eq('id', editing.id)).error
      : (await supabase.from('inventory').insert(payload)).error;
    setSaving(false);
    if (err) { toast.error(err.message); return; }
    toast.success(editing ? 'Asset updated' : 'Asset created');
    setDialogOpen(false);
    load();
  };

  const refName = (id: string | null, refs: Ref[]) => refs.find((r) => r.id === id)?.name
    ?? (refs.find((r) => r.id === id) ? `${(refs.find((r) => r.id) as Ref).zone}-${(refs.find((r) => r.id) as Ref).rack}-${(refs.find((r) => r.id) as Ref).shelf}` : '—');

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} of {rows.length} assets · {formatMoney(rows.reduce((s, r) => s + r.asset_value * r.quantity_on_hand, 0))} total value</p>
        </div>
        {admin && (
          <div className="flex gap-2">
            <Button onClick={exportExcel} variant="outline" className="font-semibold">
              <FileSpreadsheet className="h-4 w-4 mr-2" /> Export Excel
            </Button>
            <Button onClick={openCreate} className="font-semibold">
              <Plus className="h-4 w-4 mr-2" /> Add Asset
            </Button>
          </div>
        )}
        {!admin && (
          <Button onClick={exportExcel} variant="outline" className="font-semibold">
            <FileSpreadsheet className="h-4 w-4 mr-2" /> Export Excel
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search asset, model, serial, PO, supplier…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.code} — {p.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="card-shadow border-none overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  {['Asset', 'Model', 'Category', 'Project', 'Location', 'Status', 'On Hand', 'Avail', 'Assigned', 'Maint.', 'Resv.', 'Scrap', 'Value', 'Calib. Due', ''].map((h) => (
                    <th key={h} className="px-3 py-2.5 text-xs font-semibold text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={15} className="p-8 text-center text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></td></tr>
                )}
                {!loading && filtered.length === 0 && (
                  <tr><td colSpan={15} className="p-10 text-center text-muted-foreground"><Package className="h-8 w-8 mx-auto mb-2 opacity-40" />No assets found.</td></tr>
                )}
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/40 transition-colors">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <button onClick={() => admin && openEdit(r)} className="font-semibold text-primary hover:underline text-left">
                        {r.asset_id}
                      </button>
                      <p className="text-xs text-muted-foreground">{r.brand} · {r.serial_number ?? '—'}</p>
                    </td>
                    <td className="px-3 py-2.5 max-w-44 truncate">{r.model ?? '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{refName(r.category_id, categories)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{refName(r.project_id, projects)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{r.location_id ? refName(r.location_id, locations) : '—'}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={r.status} /></td>
                    <td className="px-3 py-2.5 font-semibold text-center">{r.quantity_on_hand}</td>
                    <td className="px-3 py-2.5 text-center text-emerald-600 dark:text-emerald-400">{r.quantity_available}</td>
                    <td className="px-3 py-2.5 text-center text-blue-600 dark:text-blue-400">{r.quantity_assigned}</td>
                    <td className="px-3 py-2.5 text-center text-orange-600 dark:text-orange-400">{r.quantity_maintenance}</td>
                    <td className="px-3 py-2.5 text-center text-amber-600 dark:text-amber-400">{r.quantity_reserved}</td>
                    <td className="px-3 py-2.5 text-center text-zinc-500">{r.quantity_scrapped}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatMoney(r.asset_value)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(r.calibration_date)}</td>
                    <td className="px-3 py-2.5">{admin && <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>Edit</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.asset_id}` : 'Add Asset'}</DialogTitle>
            <DialogDescription>Fill in asset details. Quantities are tracked per state for clear stock visibility.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="grid grid-cols-2 gap-3">
            {([
              ['Asset ID *', 'asset_id', 'text', true],
              ['Model', 'model', 'text'],
              ['Description', 'description', 'textarea'],
              ['Brand', 'brand', 'text'],
              ['Serial Number', 'serial_number', 'text'],
              ['Purchase Order', 'purchase_order', 'text'],
              ['Supplier', 'supplier', 'text'],
              ['Asset Value (USD)', 'asset_value', 'number'],
            ] as const).map(([label, key, type, required]) => (
              <div key={key} className="space-y-1.5 col-span-1">
                <Label htmlFor={key}>{label}</Label>
                {type === 'textarea' ? (
                  <Textarea id={key} rows={2} value={String(form[key as keyof InvRow] ?? '')} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                ) : (
                  <Input id={key} type={type} required={required} value={String(form[key as keyof InvRow] ?? '')} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                )}
              </div>
            ))}
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category_id ?? 'none'} onValueChange={(v) => setForm({ ...form, category_id: v === 'none' ? null : v })}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent><SelectItem value="none">None</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select value={form.project_id ?? 'none'} onValueChange={(v) => setForm({ ...form, project_id: v === 'none' ? null : v })}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent><SelectItem value="none">None</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Select value={form.location_id ?? 'none'} onValueChange={(v) => setForm({ ...form, location_id: v === 'none' ? null : v })}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent><SelectItem value="none">None</SelectItem>{locations.map((l) => <SelectItem key={l.id} value={l.id}>{`${l.zone}-${l.rack}-${l.shelf}${l.bin ? '-' + l.bin : ''}`}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Current Owner</Label>
              <Select value={form.current_owner ?? 'none'} onValueChange={(v) => setForm({ ...form, current_owner: v === 'none' ? null : v })}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent><SelectItem value="none">Unassigned</SelectItem>{profiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name || p.email}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {([['Purchase Date', 'purchase_date'], ['Warranty Expiration', 'warranty_expiration'], ['Calibration Date', 'calibration_date']] as const).map(([label, key]) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={key}>{label}</Label>
                <Input id={key} type="date" value={String(form[key as keyof InvRow] ?? '')} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              </div>
            ))}
            <div className="col-span-2 border-t pt-3">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Quantity breakdown (the On-Hand split)</Label>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mt-2">
                {([['On Hand', 'quantity_on_hand'], ['Available', 'quantity_available'], ['Assigned', 'quantity_assigned'], ['Maintenance', 'quantity_maintenance'], ['Reserved', 'quantity_reserved'], ['Scrapped', 'quantity_scrapped']] as const).map(([label, key]) => (
                  <div key={key} className="space-y-1">
                    <Label htmlFor={key} className="text-xs">{label}</Label>
                    <Input id={key} type="number" min={0} value={Number(form[key as keyof InvRow] ?? 0)} onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })} />
                  </div>
                ))}
              </div>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes ?? ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes…" />
            </div>
            <div className="col-span-2 flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving} className="font-semibold">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? 'Save changes' : 'Create asset'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
