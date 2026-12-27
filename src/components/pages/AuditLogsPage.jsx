import React, { useEffect, useMemo, useState } from 'react';
import { getActivityLogs } from '../../localDb/auditLog';
import { ScrollText, Search, Download, RefreshCw, ShieldCheck, Activity } from 'lucide-react';
import { exportCleanCsv } from '../../utils/exportHelpers';

export default function AuditLogsPage({ defaultModule = 'ALL' }) {
  const [logs, setLogs] = useState([]);
  const [moduleFilter, setModuleFilter] = useState(defaultModule);
  const [search, setSearch] = useState('');

  const refresh = () => {
    setLogs(getActivityLogs('ALL'));
  };

  useEffect(() => {
    setModuleFilter(defaultModule);
    refresh();
  }, [defaultModule]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (moduleFilter !== 'ALL' && entry.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        String(entry.action || '').toLowerCase().includes(q) ||
        String(entry.details || '').toLowerCase().includes(q) ||
        String(entry.target || '').toLowerCase().includes(q) ||
        String(entry.userName || '').toLowerCase().includes(q) ||
        String(entry.userEmail || '').toLowerCase().includes(q)
      );
    });
  }, [logs, moduleFilter, search]);

  const exportCsv = () => {
    if (!filtered.length) return;
    const rows = filtered.map((l) => ({
      Timestamp: new Date(l.timestamp).toLocaleString('en-IN'),
      Module: l.module,
      Action: l.action,
      Target: l.target,
      Details: l.details,
      User: l.userName,
      Email: l.userEmail,
      Role: l.userRole,
    }));
    exportCleanCsv(
      rows,
      `CareFlow_${moduleFilter}_Audit_Logs_${new Date().toISOString().split('T')[0]}.csv`
    );
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <ScrollText className="h-6 w-6 text-indigo-600" />
            {defaultModule === 'RRCP' ? 'MedLedger Audit Logs' : defaultModule === 'HIS' ? 'HIS Operations Audit Logs' : 'System Audit Logs'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Full activity trail tracking who did what and when across HIS and RRCP.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={refresh} className="brand-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button onClick={exportCsv} className="brand-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="brand-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, target, user..."
            className="brand-input w-full pl-9 py-2 text-xs"
          />
        </div>

        <div className="inline-flex gap-1 p-1 rounded-xl bg-slate-100">
          {['ALL', 'HIS', 'RRCP', 'AUTH'].map((m) => (
            <button
              key={m}
              onClick={() => setModuleFilter(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                moduleFilter === m
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Logs Table */}
      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left whitespace-nowrap">Timestamp</th>
                <th className="px-4 py-3 text-center">Module</th>
                <th className="px-4 py-3 text-left">Action</th>
                <th className="px-4 py-3 text-left">Target</th>
                <th className="px-4 py-3 text-left">Details</th>
                <th className="px-4 py-3 text-left">User</th>
                <th className="px-4 py-3 text-left">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50 transition">
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                    {new Date(l.timestamp).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      l.module === 'RRCP'
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        : l.module === 'HIS'
                        ? 'bg-teal-50 text-teal-700 border border-teal-200'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}>
                      {l.module === 'RRCP' ? <ShieldCheck className="h-3 w-3" /> : <Activity className="h-3 w-3" />}
                      {l.module}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">{l.action}</td>
                  <td className="px-4 py-3 font-mono text-slate-700">{l.target || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{l.details || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{l.userName}</div>
                    <div className="text-[10px] text-slate-400">{l.userEmail}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{l.userRole}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-sm text-slate-500">
                    No activity logs recorded yet for this filter. Perform an action in HIS or RRCP to see it logged here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
