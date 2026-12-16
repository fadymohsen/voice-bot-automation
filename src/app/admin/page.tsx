"use client";

import Image from "next/image";
import { useState, useEffect, useCallback } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "https://voice-bot-api-production.up.railway.app";

// ── Types ────────────────────────────────────────────────────────────────────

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

// ── Nav ──────────────────────────────────────────────────────────────────────

const NAV_ITEMS = [
  {
    label: "Overview",
    href: "/admin",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" />
      </svg>
    ),
  },
  {
    label: "Test Runs",
    href: "/admin/test-runs",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
      </svg>
    ),
  },
  {
    label: "Knowledge Base",
    href: "/admin/knowledge-base",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z" />
      </svg>
    ),
  },
  {
    label: "Reports",
    href: "/admin/reports",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
      </svg>
    ),
  },
  {
    label: "Settings",
    href: "/admin/settings",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
      </svg>
    ),
  },
];

const STATUS_STYLES: Record<string, string> = {
  passed: "bg-green-50 text-green-700",
  failed: "bg-red-50 text-red-600",
  running: "bg-blue-50 text-blue-600",
  pending: "bg-gray-100 text-gray-500",
};

// ── Skeleton ─────────────────────────────────────────────────────────────────

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-gray-100 ${className}`} />;
}

// ── Main ─────────────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const [statsRes, runsRes] = await Promise.all([
        fetch(`${API}/api/test-runs/stats`),
        fetch(`${API}/api/test-runs`),
      ]);

      if (!statsRes.ok || !runsRes.ok) throw new Error("API error");

      const [statsData, runsData] = await Promise.all([
        statsRes.json(),
        runsRes.json(),
      ]);

      setStats(statsData);
      setRuns(runsData);
      setLastRefresh(new Date());
    } catch {
      setError("Could not reach the API. Check that the backend is running.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    // Auto-refresh every 15s while any run is active
    const interval = setInterval(() => {
      if (runs.some((r) => r.status === "running")) fetchData();
    }, 15000);
    return () => clearInterval(interval);
  }, [fetchData, runs]);

  const statCards = stats
    ? [
        {
          label: "Total Test Runs",
          value: String(stats.totalRuns),
          sub: `${stats.running} running now`,
          up: null,
          icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
            </svg>
          ),
        },
        {
          label: "Pass Rate",
          value: `${stats.avgPassRate}%`,
          sub: `${stats.passed} runs passed`,
          up: true,
          icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          ),
        },
        {
          label: "Failed Runs",
          value: String(stats.failed),
          sub: "needs review",
          up: false,
          icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          ),
        },
        {
          label: "Currently Running",
          value: String(stats.running),
          sub: "active pipelines",
          up: null,
          icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          ),
        },
      ]
    : null;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 bg-white border-r border-gray-100 flex flex-col sticky top-0 h-screen">
        <div className="px-5 h-16 flex items-center border-b border-gray-100">
          <a href="/">
            <Image src="/ist-logo.png" alt="IST Networks" width={48} height={34} priority />
          </a>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          <p className="px-2 pb-2 text-[10px] font-semibold tracking-widest uppercase text-gray-400">Menu</p>
          {NAV_ITEMS.map((item) => {
            const active = activeNav === item.label;
            return (
              <button
                key={item.label}
                onClick={() => setActiveNav(item.label)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left ${
                  active ? "text-white" : "text-gray-500 hover:bg-gray-50 hover:text-gray-800"
                }`}
                style={active ? { backgroundColor: "#0075BE" } : {}}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="px-5 py-4 border-t border-gray-100">
          <a href="/" className="flex items-center gap-2 text-xs text-gray-400 hover:text-gray-600 transition-colors">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" />
            </svg>
            Back to app
          </a>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-100 px-8 h-16 flex items-center justify-between sticky top-0 z-10">
          <div>
            <h1 className="text-base font-semibold text-gray-900">Dashboard</h1>
            <p className="text-xs text-gray-400">
              {lastRefresh ? `Last updated ${lastRefresh.toLocaleTimeString()}` : "Loading..."}
              {runs.some((r) => r.status === "running") && (
                <span className="ml-2 text-blue-500 font-medium">· auto-refreshing</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 transition-colors px-3 py-1.5 rounded-lg hover:bg-gray-50"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
              Refresh
            </button>
            <a
              href="/step-1-upload-docs"
              className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: "#0075BE" }}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              New Test Run
            </a>
          </div>
        </header>

        <main className="flex-1 px-8 py-8 space-y-8">
          {/* Error banner */}
          {error && (
            <div className="flex items-center gap-3 bg-red-50 border border-red-100 rounded-xl px-5 py-4 text-sm text-red-600">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
              </svg>
              {error}
              <button onClick={fetchData} className="ml-auto font-semibold underline underline-offset-2">Retry</button>
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-100 px-5 py-5 space-y-3">
                    <div className="flex justify-between">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-8 w-8 rounded-lg" />
                    </div>
                    <Skeleton className="h-7 w-16" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                ))
              : statCards?.map((s) => (
                  <div key={s.label} className="bg-white rounded-xl border border-gray-100 px-5 py-5">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-xs font-medium text-gray-500">{s.label}</p>
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#e8f3fb", color: "#0075BE" }}>
                        {s.icon}
                      </div>
                    </div>
                    <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                    <p className={`text-xs mt-1 font-medium ${s.up === true ? "text-green-500" : s.up === false ? "text-red-400" : "text-gray-400"}`}>
                      {s.sub}
                    </p>
                  </div>
                ))}
          </div>

          {/* Recent runs */}
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">Recent Test Runs</h2>
              {!loading && <span className="text-xs text-gray-400">{runs.length} runs</span>}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500">Run ID</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500">Knowledge Base</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500">Status</th>
                    <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500">Cases</th>
                    <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500">Pass</th>
                    <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500">Fail</th>
                    <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500">Pass Rate</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {loading
                    ? Array.from({ length: 5 }).map((_, i) => (
                        <tr key={i}>
                          {Array.from({ length: 8 }).map((_, j) => (
                            <td key={j} className="px-6 py-4">
                              <Skeleton className="h-3 w-full" />
                            </td>
                          ))}
                        </tr>
                      ))
                    : runs.length === 0
                    ? (
                        <tr>
                          <td colSpan={8} className="px-6 py-16 text-center text-sm text-gray-400">
                            No test runs yet.{" "}
                            <a href="/step-1-upload-docs" className="font-semibold" style={{ color: "#0075BE" }}>
                              Start your first run
                            </a>
                          </td>
                        </tr>
                      )
                    : runs.map((run) => (
                        <tr key={run.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="px-6 py-3.5 font-mono text-xs text-gray-400">{run.id.slice(0, 8)}…</td>
                          <td className="px-6 py-3.5 text-sm font-medium text-gray-800">{run.knowledgeBaseName}</td>
                          <td className="px-6 py-3.5">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${STATUS_STYLES[run.status]}`}>
                              {run.status === "running" && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
                              {run.status}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-right text-sm text-gray-600">{run.totalCases}</td>
                          <td className="px-6 py-3.5 text-right text-sm font-medium text-green-600">{run.passedCases}</td>
                          <td className="px-6 py-3.5 text-right text-sm font-medium text-red-500">{run.failedCases}</td>
                          <td className="px-6 py-3.5 text-right text-sm text-gray-600">
                            {run.passRate != null ? `${run.passRate.toFixed(1)}%` : "—"}
                          </td>
                          <td className="px-6 py-3.5 text-xs text-gray-400">
                            {new Date(run.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
