import { CardSkeleton, TableSkeleton, Skeleton } from '@/components/ui/Skeleton';

export default function DashboardLoading() {
  return (
    <div className="space-y-6 p-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <Skeleton className="mb-3 h-5 w-48" />
        <TableSkeleton rows={6} cols={4} />
      </div>
    </div>
  );
}
