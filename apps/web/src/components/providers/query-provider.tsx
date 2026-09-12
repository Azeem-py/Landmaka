'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider, QueryCache } from '@tanstack/react-query';
import { toast } from 'sonner';

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message || 'An unexpected error occurred. Please try again.';
  if (typeof error === 'string') return error;
  return 'An unexpected error occurred. Please try again.';
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // Toast once for background query failures (pages render ErrorAlert inline).
        // Mutations toast locally in their onError handlers to avoid duplicates.
        queryCache: new QueryCache({
          onError: (error) => {
            toast.error(errorMessage(error));
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes cache
            retry: 1,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: 0,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

export default QueryProvider;
