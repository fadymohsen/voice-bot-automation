"use client";

import { useState, useEffect, useCallback } from "react";
import { authFetch } from "@/lib/authFetch";

const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";

interface TestRun {
  id: string;
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  status: "pending" | "running" | "passed" | "failed";
  totalCases: number;
  passedCases: number;
  failedCases: number;
  passRate: number;
  botPhoneNumber?: string;
  createdAt: string;
  updatedAt: string;
}

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-gray-100 ${className}`} />;
}

const STATUS_STYLES: Record<string, { pill: string; dot?: string }> = {
  passed: { pill: "bg-green-50 text-green-700" },
  failed: { pill: "bg-red-50 text-red-600" },
  running: { pill: "bg-blue-50 text-blue-600", dot: "bg-blue-500" },
  pending: { pill: "bg-gray-100 text-gray-500" },
};

const FILTERS = ["All", "Running", "Passed", "Failed", "Pending"] as const;
type Filter = (typeof FILTERS)[number];

export default function TestRunsPage() {
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const fetchRuns = useCallback(async () => {
    try {
      setError(null);
      const res = await authFetch(`${API}/api/test-runs`);
      if (!res.ok) throw new Error("Failed to load runs");
      setRuns(await res.json());
    } catch {
      setError("Could not load test runs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRuns();
    const iv = setInterval(() => {
      if (runs.some((r) => r.status === "running")) fetchRuns();
    }, 10000);
    return () => clearInterval(iv);
  }, [fetchRuns, runs]);

  const filtered = runs.filter((r) => {
    const matchStatus = filter === "All" || r.status === filter.toLowerCase();
    const matchSearch = r.knowledgeBaseName.toLowerCase().includes(search.toLowerCase()) || r.id.includes(search);
    return matchStatus && matchSearch;
  });

  const counts = {
    All: runs.length,
    Running: runs.filter((r) => r.status === "running").length,
    Passed: runs.filter((r) => r.status === "passed").length,
    Failed: runs.filter((r) => r.status === "failed").length,
    Pending: runs.filter((r) => r.status === "pending").length,
  };

  return (
    <>
      <header className="bg-white border-b border-gray-100 px-8 h-16 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="text-base font-semibold text-gray-900">Test Runs</h1>
          <p className="text-xs text-gray-400">{loading ? "Loading…" : `${runs.length} total runs`}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={fetchRuns} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 transition-colors px-3 py-1.5 rounded-lg hover:bg-gray-50">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
            Refresh
          </button>
          <a href="/step-1-upload-docs" className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full text-white hover:opacity-90 transition-opacity" style={{ backgroundColor: "#0075BE" }}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
            New Run
          </a>
        </div>
      </header>

      <main className="flex-1 px-8 py-8 space-y-6">
        {error && (
          <div className="flex items-center gap-3 bg-red-50 border border-red-100 rounded-xl px-5 py-4 text-sm text-red-600">
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" /></svg>
            {error}
            <button onClick={fetchRuns} className="ml-auto font-semibold underline underline-offset-2">Retry</button>
          </div>
        )}

        {/* Filter + search bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          <div className="flex gap-1 bg-white border border-gray-100 rounded-xl p-1">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  filter === f ? "text-white shadow-sm" : "text-gray-500 hover:text-gray-800"
                }`}
                style={filter === f ? { backgroundColor: "#0075BE" } : {}}
              >
                {f}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${filter === f ? "bg-white/20 text-white" : "bg-gray-100 text-gray-400"}`}>
                  {counts[f]}
                </span>
              </button>
            ))}
          </div>
          <div className="relative ml-auto">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" /></svg>
            <input
              type="text"
              placeholder="Search by KB name or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#0075BE] transition-colors w-64"
            />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  {["Run ID", "Knowledge Base", "Status", "Total", "Passed", "Failed", "Pass Rate", "Date"].map((h, i) => (
                    <th key={h} className={`px-6 py-3 text-xs font-semibold text-gray-500 ${i > 2 ? "text-right" : "text-left"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}>{Array.from({ length: 8 }).map((_, j) => <td key={j} className="px-6 py-4"><Skeleton className="h-3 w-full" /></td>)}</tr>
                    ))
                  : filtered.length === 0
                  ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-20 text-center">
                        <div className="flex flex-col items-center gap-2 text-gray-400">
                          <svg className="w-8 h-8 text-gray-200" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" /></svg>
                          <p className="text-sm">{runs.length === 0 ? "No test runs yet" : "No runs match your filter"}</p>
                          {runs.length === 0 && (
                            <a href="/step-1-upload-docs" className="text-sm font-semibold mt-1" style={{ color: "#0075BE" }}>Start your first run →</a>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                  : filtered.map((run) => {
                    const s = STATUS_STYLES[run.status];
                    return (
                      <tr key={run.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4 font-mono text-xs text-gray-400">{run.id.slice(0, 8)}…</td>
                        <td className="px-6 py-4 font-medium text-gray-800">{run.knowledgeBaseName}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${s.pill}`}>
                            {s.dot && <span className={`w-1.5 h-1.5 rounded-full ${s.dot} animate-pulse`} />}
                            {run.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right text-gray-600">{run.totalCases}</td>
                        <td className="px-6 py-4 text-right font-medium text-green-600">{run.passedCases}</td>
                        <td className="px-6 py-4 text-right font-medium text-red-500">{run.failedCases}</td>
                        <td className="px-6 py-4 text-right">
                          {run.passRate != null ? (
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full rounded-full" style={{ width: `${run.passRate}%`, backgroundColor: run.passRate >= 80 ? "#16a34a" : run.passRate >= 50 ? "#f59e0b" : "#dc2626" }} />
                              </div>
                              <span className="text-xs text-gray-600 w-10 text-right">{run.passRate.toFixed(1)}%</span>
                            </div>
                          ) : "—"}
                        </td>
                        <td className="px-6 py-4 text-xs text-gray-400">{new Date(run.createdAt).toLocaleString()}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  );
}
