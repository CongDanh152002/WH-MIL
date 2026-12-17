import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant="outline" className={cn('capitalize border-transparent font-medium', `status-${status}`, className)}>
      {status.replace('_', ' ')}
    </Badge>
  );
}
