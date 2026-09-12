'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bike,
  Compass,
  MapPin,
  Search,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  PhoneCall,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { riderService, type ActiveTaskSummary } from '@/services/rider';

export default function RiderHubPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<ActiveTaskSummary[]>([]);
  const [searchRef, setSearchRef] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await riderService.listActiveTasks();
      setTasks(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load assigned delivery queue.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchRef.trim()) return;
    router.push(`/rider/tasks/${encodeURIComponent(searchRef.trim())}`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white">
      {/* Mobile Top Header */}
      <header className="border-b border-slate-900 bg-slate-950/90 backdrop-blur sticky top-0 z-20 px-4 py-3 max-w-md mx-auto w-full">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-900/40">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-white">Ibrahim</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-semibold px-1.5 py-0.2 rounded border border-emerald-500/30">
                  Online
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Motorcycle &bull; TVS Neo XR</p>
            </div>
          </div>
          <button
            onClick={loadTasks}
            disabled={isLoading}
            className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white active:scale-95 transition-all"
            title="Refresh Tasks"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-md mx-auto w-full p-4 space-y-4">
        {/* Quick Search / Direct Jump */}
        <form onSubmit={handleQuickJump} className="relative">
          <input
            type="text"
            value={searchRef}
            onChange={(e) => setSearchRef(e.target.value)}
            placeholder="Enter tracking reference (e.g. LM-001)..."
            className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-white placeholder-slate-500 text-xs rounded-xl py-3 pl-9 pr-20 transition-all outline-none"
          />
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
          <button
            type="submit"
            disabled={!searchRef.trim()}
            className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold text-xs rounded-lg transition-all"
          >
            Open
          </button>
        </form>

        {/* Spatial Intelligence Banner */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 border border-emerald-500/20 rounded-2xl p-4">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Landmaka Spatial Pilot
              </span>
              <h2 className="text-sm font-bold text-white">No-Call Delivery Active</h2>
              <p className="text-xs text-slate-400">
                Gate photos, unit paths, and instant OTP verification enabled.
              </p>
            </div>
            <div className="text-right">
              <span className="text-lg font-black text-emerald-400 font-mono">
                {tasks.length}
              </span>
              <span className="text-[10px] text-slate-400 block">Pending Drops</span>
            </div>
          </div>
        </div>

        {/* Task Queue List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Active Assignments ({tasks.length})
            </h3>
            <span className="text-[11px] text-slate-500 font-medium">Lagos Corridor</span>
          </div>

          {isLoading && (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin text-emerald-400" />
              <span className="text-xs">Fetching assigned deliveries...</span>
            </div>
          )}

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {!isLoading && !error && tasks.length === 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <h4 className="text-sm font-bold text-white">Queue Clear</h4>
              <p className="text-xs text-slate-400">
                No active delivery tasks pending right now. New dispatch assignments will appear here.
              </p>
            </div>
          )}

          {!isLoading &&
            tasks.map((task) => (
              <Link
                key={task.id}
                href={`/rider/tasks/${encodeURIComponent(task.id)}`}
                className="block bg-slate-900 hover:bg-slate-850 active:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 rounded-2xl p-4 transition-all group shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-emerald-400">
                        {task.trackingReference}
                      </span>
                      <span
                        className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          task.status === 'IN_TRANSIT'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        }`}
                      >
                        {task.status === 'IN_TRANSIT' ? 'En Route' : task.status}
                      </span>
                      {task.expectedOtpRequired && (
                        <span className="text-[9px] bg-purple-500/20 text-purple-300 font-semibold px-1.5 py-0.5 rounded border border-purple-500/30">
                          OTP Required
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-white truncate">
                      {task.recipientName}
                    </h4>

                    <div className="flex items-center gap-1 text-xs text-slate-300 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">{task.landmarkText}</span>
                    </div>

                    {task.gateDescription && (
                      <p className="text-[11px] text-slate-400 truncate pl-4">
                        🚪 {task.gateDescription}
                      </p>
                    )}
                  </div>

                  <div className="w-8 h-8 rounded-full bg-slate-800 group-hover:bg-emerald-600 flex items-center justify-center text-slate-400 group-hover:text-white transition-all shrink-0 mt-2">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>
            ))}
        </div>
      </main>

      {/* Mobile Footer */}
      <footer className="border-t border-slate-900 py-3 text-center text-[10px] text-slate-500 max-w-md mx-auto w-full">
        Landmaka Courier Cockpit &bull; Optimized for Mobile Dispatch
      </footer>
    </div>
  );
}
