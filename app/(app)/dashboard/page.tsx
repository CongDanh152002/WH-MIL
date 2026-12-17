'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend,
} from 'recharts';
import {
  Package, PackageCheck, Handshake, Wrench, Trash2, AlertTriangle, ArrowLeftRight,
} from 'lucide-react';
import { formatDateTime, formatMoney } from '@/lib/constants';

const COLORS = ['#E31837', '#1F1F1F', '#00C853', '#FF9800', '#2196F3', '#9C27B0', '#607D8B'];

interface InvRow { id: string; asset_id: string; model: string; status: string; quantity_on_hand: number; quantity_available: number; quantity_assigned: number; quantity_maintenance: number; quantity_reserved: number; quantity_scrapped: number; asset_value: number; category_id: string | null; project_id: string | null; }
interface Category { id: string; name: string }
interface Project { id: string; name: string; code: string }
interface TransferRow { id: string; status: string; reason: string; created_at: string; inventory: { asset_id: string; model: string } | null; to_user: { full_name: string; email: string } | null }
interface TxRow { id: string; type: string; created_at: string; comments: string | null; inventory: { asset_id: string; model: string } | null; profiles: { full_name: string; email: string } | null }

export default function DashboardPage() {
  const { profile } = useAuth();
  const [inventory, setInventory] = useState<InvRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [transfers, setTransfers] = useState<TransferRow[]>([]);
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [inv, cats, prjs, trs, txs] = await Promise.all([
        supabase.from('inventory').select('*'),
        supabase.from('categories').select('*'),
        supabase.from('projects').select('*'),
        supabase.from('transfers').select('*, inventory(asset_id, model), to_user(full_name, email)').order('created_at', { ascending: false }).limit(5),
        supabase.from('transactions').select('*, inventory(asset_id, model), profiles(full_name, email)').order('created_at', { ascending: false }).limit(6),
      ]);
      if (inv.data) setInventory(inv.data);
      if (cats.data) setCategories(cats.data);
      if (prjs.data) setProjects(prjs.data);
      if (trs.data) setTransfers(trs.data);
      if (txs.data) setTransactions(txs.data);
      setLoading(false);
    })();
  }, []);

  const kpis = useMemo(() => {
    const total = inventory.reduce((s, r) => s + r.quantity_on_hand, 0);
    return {
      total,
      available: inventory.reduce((s, r) => s + r.quantity_available, 0),
      assigned: inventory.reduce((s, r) => s + r.quantity_assigned, 0),
      maintenance: inventory.reduce((s, r) => s + r.quantity_maintenance, 0),
      reserved: inventory.reduce((s, r) => s + r.quantity_reserved, 0),
      scrapped: inventory.reduce((s, r) => s + r.quantity_scrapped, 0),
      lowStock: inventory.filter((r) => r.quantity_on_hand > 0 && r.quantity_available <= 1).length,
      todayTx: transactions.filter((t) => new Date(t.created_at).toDateString() === new Date().toDateString()).length,
      value: inventory.reduce((s, r) => s + r.asset_value * r.quantity_on_hand, 0),
    };
  }, [inventory, transactions]);

  const distribution = useMemo(() => {
    const map = new Map<string, number>();
    inventory.forEach((r) => {
      const key = categories.find((c) => c.id === r.category_id)?.name ?? 'Other';
      map.set(key, (map.get(key) ?? 0) + r.quantity_on_hand);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [inventory, categories]);

  const projectAllocation = useMemo(() => {
    return projects.map((p) => ({
      name: p.code,
      value: inventory.filter((r) => r.project_id === p.id).reduce((s, r) => s + r.quantity_on_hand, 0),
    }));
  }, [projects, inventory]);

  const statusSplit = useMemo(() => {
    const map = new Map<string, number>();
    inventory.forEach((r) => {
      Object.entries({ available: r.quantity_available, assigned: r.quantity_assigned, maintenance: r.quantity_maintenance, reserved: r.quantity_reserved, scrapped: r.quantity_scrapped })
        .forEach(([k, v]) => map.set(k, (map.get(k) ?? 0) + v));
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [inventory]);

  const kpiCards = [
    { label: 'Total Assets', value: kpis.total, icon: Package, color: '#E31837' },
    { label: 'Available', value: kpis.available, icon: PackageCheck, color: '#00C853' },
    { label: 'Assigned', value: kpis.assigned, icon: Handshake, color: '#2196F3' },
    { label: 'Under Maintenance', value: kpis.maintenance, icon: Wrench, color: '#FF9800' },
    { label: 'Reserved', value: kpis.reserved, icon: Package, color: '#9C27B0' },
    { label: 'Scrapped', value: kpis.scrapped, icon: Trash2, color: '#607D8B' },
    { label: 'Low Stock', value: kpis.lowStock, icon: AlertTriangle, color: '#F44336' },
    { label: "Today's Transactions", value: kpis.todayTx, icon: ArrowLeftRight, color: '#1F1F1F' },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
        <div className="grid md:grid-cols-2 gap-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Welcome back, {profile?.full_name?.split(' ')[0]}</h1>
        <p className="text-sm text-muted-foreground">Here is your warehouse at a glance. Total asset value: {formatMoney(kpis.value)}</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((k) => (
          <Card key={k.label} className="card-shadow border-none kpi-bar" style={{ ['--kpi-color' as string]: k.color }}>
            <CardContent className="p-4 pt-5 flex items-start justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">{k.label}</p>
                <p className="text-3xl font-bold tracking-tight mt-1">{k.value.toLocaleString()}</p>
              </div>
              <k.icon className="h-5 w-5 shrink-0" style={{ color: k.color }} />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* charts */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Project Allocation</CardTitle></CardHeader>          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={projectAllocation}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))' }} />
                <Bar dataKey="value" name="Assets" fill="#E31837" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Asset Distribution by Category</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={distribution} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {distribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))' }} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Quantity by Status</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={statusSplit} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={90} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))' }} />
                <Bar dataKey="value" name="Units" fill="#1F1F1F" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Latest Transfer Requests</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {transfers.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No transfer requests yet.</p>}
            {transfers.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{t.inventory?.asset_id} — {t.inventory?.model}</p>
                  <p className="text-xs text-muted-foreground truncate">to {t.to_user?.full_name || t.to_user?.email} · {formatDateTime(t.created_at)}</p>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="card-shadow border-none">
          <CardHeader className="pb-2"><CardTitle className="text-base">Latest Check In / Out</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {transactions.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No transactions yet.</p>}
            {transactions.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium capitalize truncate">{t.type.replace('_', ' ')} — {t.inventory?.asset_id}</p>
                  <p className="text-xs text-muted-foreground truncate">{t.profiles?.full_name || t.profiles?.email} · {formatDateTime(t.created_at)}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
