'use client';

import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useTestWebhook, useUpdateWebhook, useWebhookConfig } from '@/services/dashboard/hook';
import { webhookFormSchema, type WebhookFormValues } from '@/services/dashboard/schemas';
import { Spinner } from '@/components/ui/Spinner';
import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField } from '@/components/ui/FormField';

const SUBSCRIBED_EVENTS = ['delivery.assigned', 'delivery.en_route', 'delivery.delivered', 'delivery.failed'];

export default function WebhooksPage() {
  const { data: serverConfig, isLoading, isError, error, refetch } = useWebhookConfig();
  const updateWebhookMutation = useUpdateWebhook();
  const testWebhookMutation = useTestWebhook();

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<WebhookFormValues>({ resolver: zodResolver(webhookFormSchema) });

  useEffect(() => {
    if (serverConfig?.webhookUrl) {
      reset({ webhookUrl: serverConfig.webhookUrl });
    }
  }, [serverConfig?.webhookUrl, reset]);

  const logs = serverConfig?.logs ?? [];
  const events = serverConfig?.subscribedEvents ?? SUBSCRIBED_EVENTS;

  const onSaveEndpoint = (values: WebhookFormValues) => {
    updateWebhookMutation.mutate(
      { webhookUrl: values.webhookUrl },
      {
        onSuccess: () => toast.success('Webhook destination URL updated.'),
        onError: (e) => toast.error(e.message),
      },
    );
  };

  const handleTestEvent = () => {
    const endpoint = getValues('webhookUrl')?.trim();
    if (!endpoint) {
      toast.error('Enter a webhook URL before sending a test event.');
      return;
    }
    testWebhookMutation.mutate(
      { event: 'delivery.delivered', endpoint },
      {
        onSuccess: (res) => {
          if (res?.success === false) {
            toast.error(res.message || 'Test event could not be delivered. See logs.');
          } else {
            toast.success(res?.message || 'Webhook test event dispatched.');
          }
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  return (
    <div className="p-space-lg space-y-space-lg">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-lowest p-space-lg rounded-xl shadow-xs border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-headline-lg text-on-surface font-semibold">Webhooks & Event Streams</h1>
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-label-caps text-[10px]">
              PRD FR14
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-sm mt-1">
            Real-time HTTP webhook triggers for delivery lifecycle updates (assigned, en route, delivered, failed).
          </p>
        </div>

        <button
          onClick={handleTestEvent}
          disabled={testWebhookMutation.isPending}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-body-sm font-medium shadow-xs transition-all disabled:opacity-50 shrink-0"
        >
          {testWebhookMutation.isPending ? (
            <Spinner label="Sending…" />
          ) : (
            <>
              <span className="material-symbols-outlined text-[18px]">send</span>
              <span>Send Test Event</span>
            </>
          )}
        </button>
      </div>

      {isError ? (
        <ErrorAlert
          title="Could not load webhook config"
          message={error?.message || 'Failed to load webhook configuration.'}
          onRetry={() => refetch()}
        />
      ) : null}

      {/* Webhook Configuration Form */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 p-5 space-y-4">
        <h3 className="font-semibold text-sm text-on-surface">Partner Destination Endpoint</h3>

        {isLoading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <form onSubmit={handleSubmit(onSaveEndpoint)} className="space-y-3">
            <FormField label="PAYLOAD URL (HTTPS)" error={errors.webhookUrl?.message} htmlFor="wh-url">
              <div className="flex gap-2">
                <input
                  id="wh-url"
                  type="url"
                  placeholder="https://api.example.com/webhooks/landmaka"
                  {...register('webhookUrl')}
                  className="flex-1 px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface text-xs font-mono-sm focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="submit"
                  disabled={updateWebhookMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold shadow-2xs transition-colors shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {updateWebhookMutation.isPending ? <Spinner label="Saving…" /> : 'Save URL'}
                </button>
              </div>
            </FormField>

            <div>
              <span className="font-label-caps text-[10px] text-on-surface-variant block mb-1.5">
                SUBSCRIBED EVENTS
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {events.map((evt) => (
                  <div
                    key={evt}
                    className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant/30 flex items-center gap-2"
                  >
                    <span className="w-2 h-2 rounded-full bg-tertiary"></span>
                    <span className="font-mono-sm text-xs text-on-surface">{evt}</span>
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Webhook Event Dispatch Logs */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden">
        <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between">
          <h3 className="font-semibold text-sm text-on-surface">Recent Event Deliveries</h3>
          <span className="text-xs font-mono-sm text-on-surface-variant">Auto-retry: 3 attempts with backoff</span>
        </div>

        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={4} cols={4} />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No webhook deliveries yet"
              description="Save a destination URL, then send a test event to verify connectivity."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-body-sm">
              <thead>
                <tr className="bg-surface-container-low font-label-caps text-on-surface-variant border-b border-outline-variant/30">
                  <th className="py-3 px-4">EVENT ID</th>
                  <th className="py-3 px-4">EVENT TYPE</th>
                  <th className="py-3 px-4">DESTINATION</th>
                  <th className="py-3 px-4">STATUS</th>
                  <th className="py-3 px-4 text-right">DISPATCH TIME</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {logs.map((log) => {
                  const ok = log.statusCode >= 200 && log.statusCode < 300;
                  return (
                    <tr key={log.id} className="hover:bg-surface-container-low/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono-sm text-xs font-semibold text-primary">
                        {String(log.id).slice(0, 12)}
                      </td>
                      <td className="py-3.5 px-4 font-mono-sm text-xs font-medium text-on-surface">
                        {log.event}
                      </td>
                      <td className="py-3.5 px-4 font-mono-sm text-xs text-on-surface-variant truncate max-w-xs">
                        {log.endpoint}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded font-mono-sm text-xs font-bold ${
                            ok ? 'bg-tertiary/10 text-tertiary' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {log.statusCode} {ok ? 'OK' : 'FAILED'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono-sm text-xs text-on-surface-variant text-right">
                        {log.timeAgo || (log.createdAt ? new Date(log.createdAt).toLocaleString() : '—')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
