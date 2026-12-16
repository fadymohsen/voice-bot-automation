"use client";

import { useState, useEffect, useCallback } from "react";
import { authFetch } from "@/lib/authFetch";

const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";

interface Stats {
  totalRuns: number;
  passed: number;
  failed: number;
  running: number;
  avgPassRate: string;
}
interface TestRun {
  id: string;
  knowledgeBaseName: string;
  status: "pending" | "running" | "passed" | "failed";
  totalCases: number;
  passedCases: number;
  failedCases: number;
  passRate: number;
  createdAt: string;
}

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-gray-100 ${className}`} />;
}

const STATUS_STYLES: Record<string, string> = {
  passed: "bg-green-50 text-green-700",
  failed: "bg-red-50 text-red-600",
  running: "bg-blue-50 text-blue-600",
  pending: "bg-gray-100 text-gray-500",
};

export default function OverviewPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const [sRes, rRes] = await Promise.all([
        authFetch(`${API}/api/test-runs/stats`),
        authFetch(`${API}/api/test-runs`),
      ]);
      if (!sRes.ok || !rRes.ok) throw new Error("API error");
      const [statsData, runsData] = await Promise.all([sRes.json(), rRes.json()]);
      setStats(statsData);
      setRuns(runsData);
      setLastRefresh(new Date());
    } catch {
      setError("Could not reach the API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const iv = setInterval(() => {
      if (runs.some((r) => r.status === "running")) fetchData();
    }, 15000);
    return () => clearInterval(iv);
  }, [fetchData, runs]);

  const statCards = stats
    ? [
        { label: "Total Runs", value: String(stats.totalRuns), sub: `${stats.running} running`, color: "#0075BE",
          icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" /></svg> },
        { label: "Avg Pass Rate", value: `${stats.avgPassRate}%`, sub: `${stats.passed} passed`, color: "#16a34a",
          icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg> },
        { label: "Failed Runs", value: String(stats.failed), sub: "needs review", color: "#dc2626",
          icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg> },
        { label: "Active Pipelines", value: String(stats.running), sub: "in progress", color: "#0075BE",
          icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg> },
      ]
    : null;

  return (
    <>
      {/* Top bar */}
      <header className="bg-white border-b border-gray-100 px-8 h-16 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="text-base font-semibold text-gray-900">Overview</h1>
          <p className="text-xs text-gray-400">
            {lastRefresh ? `Last updated ${lastRefresh.toLocaleTimeString()}` : "Loading..."}
            {runs.some((r) => r.status === "running") && <span className="ml-2 text-blue-500 font-medium">· auto-refreshing</span>}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={fetchData} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 transition-colors px-3 py-1.5 rounded-lg hover:bg-gray-50">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
            Refresh
          </button>
          <a href="/step-1-upload-docs" className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full text-white hover:opacity-90 transition-opacity" style={{ backgroundColor: "#0075BE" }}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
            New Test Run
          </a>
        </div>
      </header>

      <main className="flex-1 px-8 py-8 space-y-8">
        {error && (
          <div className="flex items-center gap-3 bg-red-50 border border-red-100 rounded-xl px-5 py-4 text-sm text-red-600">
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" /></svg>
            {error}
            <button onClick={fetchData} className="ml-auto font-semibold underline underline-offset-2">Retry</button>
          </div>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-gray-100 px-5 py-5 space-y-3">
                  <div className="flex justify-between"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-8 rounded-lg" /></div>
                  <Skeleton className="h-7 w-16" /><Skeleton className="h-3 w-20" />
                </div>
              ))
            : statCards?.map((s) => (
                <div key={s.label} className="bg-white rounded-xl border border-gray-100 px-5 py-5">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-medium text-gray-500">{s.label}</p>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${s.color}18`, color: s.color }}>{s.icon}</div>
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                  <p className="text-xs mt-1 text-gray-400">{s.sub}</p>
                </div>
              ))}
        </div>

        {/* Recent runs */}
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Recent Test Runs</h2>
            <a href="/admin/test-runs" className="text-xs font-medium hover:underline" style={{ color: "#0075BE" }}>View all</a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  {["Run ID", "Knowledge Base", "Status", "Cases", "Pass Rate", "Date"].map((h) => (
                    <th key={h} className={`px-6 py-3 text-xs font-semibold text-gray-500 ${h === "Cases" || h === "Pass Rate" ? "text-right" : "text-left"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading
                  ? Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}>{Array.from({ length: 6 }).map((_, j) => <td key={j} className="px-6 py-4"><Skeleton className="h-3 w-full" /></td>)}</tr>
                    ))
                  : runs.length === 0
                  ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center text-sm text-gray-400">
                        No test runs yet.{" "}
                        <a href="/step-1-upload-docs" className="font-semibold" style={{ color: "#0075BE" }}>Start your first run</a>
                      </td>
                    </tr>
                  )
                  : runs.slice(0, 5).map((run) => (
                    <tr key={run.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-3.5 font-mono text-xs text-gray-400">{run.id.slice(0, 8)}…</td>
                      <td className="px-6 py-3.5 font-medium text-gray-800">{run.knowledgeBaseName}</td>
                      <td className="px-6 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${STATUS_STYLES[run.status]}`}>
                          {run.status === "running" && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
                          {run.status}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right text-gray-600">{run.totalCases}</td>
                      <td className="px-6 py-3.5 text-right text-gray-600">
                        {run.passRate != null ? `${run.passRate.toFixed(1)}%` : "—"}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-gray-400">{new Date(run.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "Upload Knowledge Base", desc: "Add new KB documents to the pipeline", href: "/step-1-upload-docs", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z" /></svg> },
            { label: "View Knowledge Bases", desc: "Browse and manage uploaded KB files", href: "/admin/knowledge-base", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.69-6.44-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z" /></svg> },
            { label: "Review Reports", desc: "See detailed pipeline run reports", href: "/admin/reports", icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" /></svg> },
          ].map((a) => (
            <a key={a.label} href={a.href} className="bg-white rounded-xl border border-gray-100 px-5 py-5 hover:border-[#0075BE]/30 hover:shadow-sm transition-all group">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ background: "#e8f3fb", color: "#0075BE" }}>{a.icon}</div>
              <p className="text-sm font-semibold text-gray-900 mb-1 group-hover:text-[#0075BE] transition-colors">{a.label}</p>
              <p className="text-xs text-gray-400">{a.desc}</p>
            </a>
          ))}
        </div>
      </main>
    </>
  );
}
