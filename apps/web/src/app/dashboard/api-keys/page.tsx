'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useApiKeys, useCreateApiKey, useDeleteApiKey } from '@/services/dashboard/hook';
import { apiKeyFormSchema, zodResolverFor, type ApiKeyFormValues } from '@/services/dashboard/schemas';
import { Spinner } from '@/components/ui/Spinner';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FormField } from '@/components/ui/FormField';

export default function ApiKeysPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [newKeyModal, setNewKeyModal] = useState<{ rawKey: string; name: string; type: string } | null>(null);

  const { data: serverKeys, isLoading, isError, error, refetch } = useApiKeys();
  const createApiKeyMutation = useCreateApiKey();
  const deleteApiKeyMutation = useDeleteApiKey();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ApiKeyFormValues>({ resolver: zodResolverFor(apiKeyFormSchema) });

  const handleCopy = async (id: string, keyText: string) => {
    try {
      await navigator.clipboard.writeText(keyText);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const handleCreate = (values: ApiKeyFormValues) => {
    createApiKeyMutation.mutate(
      { name: values.name.trim(), type: values.type ?? 'SECRET', rateLimitPerMin: values.rateLimitPerMin ?? 1000 },
      {
        onSuccess: (res) => {
          toast.success(res.message || 'API key generated.');
          reset();
          setIsCreating(false);
          const secret = res.key?.rawKey || res.key?.key;
          if (secret && !secret.includes('••')) {
            setNewKeyModal({
              rawKey: secret,
              name: res.key.name,
              type: res.key.type,
            });
          }
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  const handleRevoke = (id: string) => {
    if (confirmRevokeId !== id) {
      setConfirmRevokeId(id);
      return;
    }
    deleteApiKeyMutation.mutate(id, {
      onSuccess: () => {
        toast.success('API key revoked.');
        setConfirmRevokeId(null);
      },
      onError: (e) => toast.error(e.message),
    });
  };

  const keys = serverKeys ?? [];

  return (
    <div className="p-space-lg space-y-space-lg">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-lowest p-space-lg rounded-xl shadow-xs border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-headline-lg text-on-surface font-semibold">API Keys & Authentication</h1>
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-label-caps text-[10px]">
              PRD FR13 & FR15
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-sm mt-1">
            Manage multi-tenant partner access tokens, rate limits, and authentication headers.
          </p>
        </div>

        <button
          onClick={() => setIsCreating(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-body-sm font-medium shadow-xs transition-all shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Generate New Key</span>
        </button>
      </div>

      {isError ? (
        <ErrorAlert
          title="Could not load API keys"
          message={error?.message || 'Failed to load API keys.'}
          onRetry={() => refetch()}
        />
      ) : null}

      {/* Create Form */}
      {isCreating && (
        <div className="bg-surface-container-lowest p-4 rounded-xl border border-primary/40 shadow-sm">
          <form onSubmit={handleSubmit(handleCreate)} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="sm:col-span-2">
              <FormField label="Key Name / Description" error={errors.name?.message} htmlFor="key-name">
                <input
                  id="key-name"
                  type="text"
                  placeholder="e.g. Staging Server Key or Driver App Key"
                  {...register('name')}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </FormField>
            </div>
            <FormField label="Type" error={errors.type?.message} htmlFor="key-type">
              <select
                id="key-type"
                {...register('type')}
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs text-on-surface"
              >
                <option value="SECRET">SECRET</option>
                <option value="PUBLIC">PUBLIC</option>
              </select>
            </FormField>
            <FormField label="Rate limit / min" error={errors.rateLimitPerMin?.message} htmlFor="key-rate">
              <input
                id="key-rate"
                type="number"
                min={10}
                max={10000}
                {...register('rateLimitPerMin')}
                className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs text-on-surface"
              />
            </FormField>
            <div className="flex gap-2 sm:col-span-4 justify-end">
              <button
                type="submit"
                disabled={createApiKeyMutation.isPending}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors disabled:opacity-60"
              >
                {createApiKeyMutation.isPending ? <Spinner label="Generating…" /> : 'Save Key'}
              </button>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Active API Keys List */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden">
        <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between">
          <h3 className="font-semibold text-sm text-on-surface">Active Partner Keys</h3>
          <span className="text-xs font-mono-sm text-on-surface-variant">{keys.length} keys</span>
        </div>

        <div className="p-4 space-y-3">
          {isLoading ? (
            <>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </>
          ) : keys.length === 0 ? (
            <EmptyState
              title="No API keys yet"
              description="Generate your first key to start authenticating partner integrations."
              action={
                <button
                  onClick={() => setIsCreating(true)}
                  className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                >
                  Generate key
                </button>
              }
            />
          ) : (
            keys.map((k) => (
              <div key={k.id} className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-on-surface">{k.name}</span>
                    <span className={`px-2 py-0.2 rounded-full text-[10px] font-label-caps font-bold ${
                      k.isActive ? 'bg-tertiary/10 text-tertiary' : 'bg-surface-variant text-on-surface-variant'
                    }`}>
                      {k.isActive ? 'ACTIVE' : 'REVOKED'}
                    </span>
                    <span className="px-1.5 py-0.2 rounded bg-surface-container-lowest text-[10px] font-mono border border-outline-variant/40 text-on-surface-variant">
                      {k.type}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-on-surface-variant font-mono uppercase tracking-wider">Masked:</span>
                    <code className="font-mono-sm text-xs bg-surface-container-lowest px-2 py-1 rounded border border-outline-variant/40 text-on-surface-variant">
                      {k.key}
                    </code>
                    <button
                      onClick={() => handleCopy(k.id, k.key)}
                      title="Copy masked key identifier"
                      className="p-1 rounded hover:bg-surface-container text-on-surface-variant text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {copiedId === k.id ? 'check' : 'content_copy'}
                      </span>
                      <span>{copiedId === k.id ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-mono-sm text-on-surface-variant">
                  <div>
                    <span className="block text-[10px] text-on-surface-variant uppercase">Rate Limit</span>
                    <span className="text-on-surface font-semibold">{k.rateLimitPerMin?.toLocaleString() || 1000} req / min</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-on-surface-variant uppercase">Created</span>
                    <span className="text-on-surface">{k.createdAt ? new Date(k.createdAt).toLocaleDateString() : '—'}</span>
                  </div>
                  <button
                    onClick={() => handleRevoke(k.id)}
                    disabled={deleteApiKeyMutation.isPending}
                    className={`px-3 py-1 rounded-md text-xs font-label-caps font-bold transition-all cursor-pointer ${
                      confirmRevokeId === k.id
                        ? 'bg-error text-on-error animate-pulse'
                        : 'bg-surface-container-high text-on-surface-variant hover:text-error hover:bg-error/10'
                    }`}
                  >
                    {confirmRevokeId === k.id ? 'Confirm Revoke?' : 'Revoke Key'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Integration Code Snippet */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 p-5 space-y-3">
        <h3 className="font-semibold text-sm text-on-surface">Quick Integration (cURL)</h3>
        <p className="text-xs text-on-surface-variant">
          Pass your API key in the <code>x-api-key</code> header with every request:
        </p>

        <pre className="p-4 rounded-lg bg-[#0b1424] text-slate-200 font-mono-sm text-xs overflow-x-auto">
{`curl -X POST http://localhost:9009/api/v1/locations \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: <your-key>" \\
  -d '{
    "latitude": 6.4474,
    "longitude": 3.4731,
    "landmarkText": "Beside Central Mosque, Yellow Gate, Surulere",
    "gateDescription": "Yellow double sliding gate",
    "contactName": "Musa Ibrahim"
  }'`}
        </pre>
      </div>

      {/* Newly Generated API Key Reveal Modal */}
      {newKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-primary">
              <span className="material-symbols-outlined text-2xl">key</span>
              <h3 className="font-headline-sm font-bold text-on-surface">Secret Key Generated</h3>
            </div>
            
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Please copy your full secret key now. For security purposes, <strong className="text-amber-600 font-semibold">it will never be displayed in full again</strong>. If lost, you will need to revoke it and generate a new key.
            </p>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                  {newKeyModal.name} ({newKeyModal.type})
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 font-medium">One-Time Display</span>
              </div>
              <div className="flex items-center gap-2 bg-surface-container-low p-2 rounded-lg border border-outline-variant/50">
                <code className="text-xs font-mono text-primary flex-1 break-all select-all font-semibold">
                  {newKeyModal.rawKey}
                </code>
                <button
                  onClick={() => handleCopy('new-generated-secret', newKeyModal.rawKey)}
                  className="px-3 py-1.5 bg-primary text-on-primary rounded-md text-xs font-medium hover:bg-primary/90 flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {copiedId === 'new-generated-secret' ? 'check' : 'content_copy'}
                  </span>
                  <span>{copiedId === 'new-generated-secret' ? 'Copied!' : 'Copy Key'}</span>
                </button>
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                onClick={() => setNewKeyModal(null)}
                className="px-4 py-2 bg-surface-container-high hover:bg-surface-container-highest text-on-surface rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              >
                I Have Saved My Secret Key
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
