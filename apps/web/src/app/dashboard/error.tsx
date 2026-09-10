'use client';

import { useEffect } from 'react';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { toast } from 'sonner';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    toast.error(error?.message || 'Dashboard failed to load.');
  }, [error]);

  return (
    <div className="space-y-4 p-6">
      <ErrorAlert
        title="Dashboard failed to load"
        message={error?.message || 'An unexpected error occurred. Please try again.'}
        onRetry={reset}
      />
    </div>
  );
}
