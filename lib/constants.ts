import type { Role } from '@/components/auth-provider';

export const STATUSES = [
  'available',
  'assigned',
  'reserved',
  'maintenance',
  'calibration',
  'lost',
  'scrapped',
] as const;

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  engineer: 'Engineer',
  technician: 'Technician',
  manager: 'Manager',
  guest: 'Guest',
};

export function isAdmin(role?: string) {
  return role === 'admin';
}
export function isApprover(role?: string) {
  return role === 'admin' || role === 'manager';
}
export function isMaintenanceStaff(role?: string) {
  return role === 'admin' || role === 'engineer' || role === 'technician';
}
export function isCalibrationStaff(role?: string) {
  return role === 'admin' || role === 'technician';
}

export function formatDate(d?: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(d?: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function formatMoney(v?: number | null) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v ?? 0);
}

export function daysUntil(d?: string | null): number | null {
  if (!d) return null;
  const diff = new Date(d).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}
