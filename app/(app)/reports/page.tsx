'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from 'recharts';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { formatMoney } from '@/lib/constants';

interface InvRow { id: string; asset_id: string; model: string | null; status: string; quantity_on_hand: number; quantity_available: number; quantity_assigned: number; quantity_maintenance: number; quantity_reserved: number; quantity_scrapped: number; asset_value: number; project_id: string | null; purchase_date: string | null }
interface Project { id: string; name: string; code: string }
interface MaintRow { cost: number; status: string; created_at: string }
interface ScrapRow { quantity: number; scrap_cost: number; created_at: string; status: string }
interface TxRow { id: string; created_at: string; type: string }

function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [inventory, setInventory] = useState<InvRow[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [maintenance, setMaintenance] = useState<MaintRow[]>([]);
  const [scrap, setScrap] = useState<ScrapRow[]>([]);
  const [txs, setTxs] = useState<TxRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [inv, prj, mnt, scr, tx] = await Promise.all([
        supabase.from('inventory').select('*'),
        supabase.from('projects').select('id, name, code'),
        supabase.from('maintenance_tickets').select('cost, status, created_at'),
        supabase.from('scrap_requests').select('quantity, scrap_cost, created_at, status'),
        supabase.from('transactions').select('id, created_at, type'),
      ]);
      if (inv.data) setInventory(inv.data);
      if (prj.data) setProjects(prj.data);
      if (mnt.data) setMaintenance(mnt.data);
      if (scr.data) setScrap(scr.data);
      if (tx.data) setTxs(tx.data);
      setLoading(false);
    })();
  }, []);

  const utilization = useMemo(() => {
    const total = inventory.reduce((s, r) => s + r.quantity_on_hand, 0) || 1;
    const busy = inventory.reduce((s, r) => s + r.quantity_assigned + r.quantity_maintenance + r.quantity_reserved, 0);
    return Math.round((busy / total) * 100);
  }, [inventory]);

  const inventoryTrend = useMemo(() => {
    // group asset purchase dates into months
    const map = new Map<string, number>();
    inventory.forEach((r) => {
      if (!r.purchase_date) return;
      const key = r.purchase_date.slice(0, 7);
      map.set(key, (map.get(key) ?? 0) + r.quantity_on_hand);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([month, units]) => ({ month, units }));
  }, [inventory]);

  const maintenanceCost = useMemo(() => {
    const map = new Map<string, number>();
    maintenance.forEach((m) => {
      const key = m.created_at.slice(0, 7);
      map.set(key, (map.get(key) ?? 0) + Number(m.cost));
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([month, cost]) => ({ month, cost }));
  }, [maintenance]);

  const scrapTrend = useMemo(() => {
    const map = new Map<string, number>();
    scrap.forEach((s) => {
      const key = s.created_at.slice(0, 7);
      map.set(key, (map.get(key) ?? 0) + s.quantity);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([month, units]) => ({ month, units }));
  }, [scrap]);

  const projectValue = useMemo(() => projects.map((p) => ({
    name: p.code,
    value: inventory.filter((r) => r.project_id === p.id).reduce((s, r) => s + r.asset_value * r.quantity_on_hand, 0),
  })), [projects, inventory]);

  const exportInventory = () => downloadCsv('inventory-report.csv', inventory.map((r) => ({
    asset_id: r.asset_id, model: r.model, status: r.status, on_hand: r.quantity_on_hand, available: r.quantity_available,
    assigned: r.quantity_assigned, maintenance: r.quantity_maintenance, reserved: r.quantity_reserved, scrapped: r.quantity_scrapped,
    asset_value: r.asset_value, total_value: r.asset_value * r.quantity_on_hand,
  })));

  const exportMaintenance = () => downloadCsv('maintenance-report.csv', maintenance.map((m) => ({ status: m.status, cost: m.cost, created_at: m.created_at })));

  if (loading) return <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-xl" />)}</div>;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
          <p className="text-sm text-muted-foreground">Tool utilization {utilization}% · asset value {formatMoney(inventory.reduce((s, r) => s + r.asset_value * r.quantity_on_hand, 0))}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportInventory} className="font-semibold"><FileSpreadsheet className="h-4 w-4 mr-2" /> Export inventory CSV</Button>
          <Button variant="outline" onClick={exportMaintenance} className="font-semibold"><FileText className="h-4 w-4 mr-2" /> Export maintenance CSV</Button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Inventory trend (by purchase month)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={inventoryTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))' }} />
                <Line type="monotone" dataKey="units" stroke="#E31837" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Maintenance cost by month</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={maintenanceCost}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))' }} />
                <Bar dataKey="cost" name="Cost (USD)" fill="#FF9800" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Scrap trend (units by month)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={scrapTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))' }} />
                <Bar dataKey="units" name="Units scrapped" fill="#607D8B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Asset value by project</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={projectValue}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))' }} />
                <Bar dataKey="value" name="Value (USD)" fill="#1F1F1F" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
